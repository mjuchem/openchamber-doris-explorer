import mysql from "mysql2/promise";

function ident(name) {
  if (typeof name !== "string" || !name || name.includes("\0")) throw new Error("Missing or invalid Doris identifier.");
  return "`" + name.replaceAll("`", "``") + "`";
}

// Each request owns its catalog/database session. Never leak SWITCH or USE across tabs.
async function run(dsn, work) {
  const url = new URL(dsn);
  if (!url.hostname || !url.username) throw new Error("Doris requires an FE hostname and user.");
  if ([...url.searchParams.keys()].some(k => k !== "ssl") || !["true", "false", null].includes(url.searchParams.get("ssl"))) {
    throw new Error("Only ?ssl=true or ?ssl=false is supported.");
  }
  const client = await mysql.createConnection({
    host: url.hostname.replace(/^\[|\]$/g, ""), port: Number(url.port || 9030),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: url.searchParams.get("ssl") === "true" ? { rejectUnauthorized: true, verifyIdentity: true } : undefined,
    flags: "-LOCAL_FILES", multipleStatements: false, rowsAsArray: true,
    dateStrings: true, supportBigNumbers: true, bigNumberStrings: true, connectTimeout: 5000,
  });
  const execute = async sql => (await client.query({ sql, timeout: 15000 }))[0];
  try {
    return await work(execute, client, decodeURIComponent(url.pathname.slice(1)));
  } finally {
    client.destroy();
  }
}

async function selectCatalog(execute, catalog) {
  // A user's default_init_catalog can point at an external catalog.
  await execute(`SWITCH ${ident(catalog || "internal")}`);
}

export function introspect(dsn, selected) {
  return run(dsn, async (execute, client, database) => {
    const catalogs = (await execute("SHOW CATALOGS")).map(row => row[1]);
    const catalog = selected || (catalogs.includes("internal") ? "internal" : catalogs[0]);
    if (!catalogs.includes(catalog)) throw new Error("No accessible Doris catalog selected.");
    await selectCatalog(execute, catalog);
    const schemas = (await execute("SHOW DATABASES")).map(([name]) => ({ name, tables: [], lazy: true }));
    if (catalog === "internal" && database) await execute(`USE ${ident(database)}`);
    return { catalogs, catalog, schemas };
  });
}

export function tables(dsn, catalog, schema) {
  return run(dsn, async execute => {
    await selectCatalog(execute, catalog);
    const rows = await execute(`SHOW FULL TABLES FROM ${ident(schema)}`);
    const objects = new Map(rows.map(([name, type]) => [name,
      /materialized/i.test(type) ? "matview" : /view/i.test(type) ? "view" : "table"]));
    // Older releases report async materialized views as BASE TABLE.
    if (catalog === "internal" && !/['\\]/.test(schema)) {
      try {
        const views = await execute(`SELECT Name FROM mvs('database' = '${schema}')`);
        for (const [name] of views) objects.set(name, "matview");
      } catch (error) {
        // mvs() is optional on older servers and restricted accounts.
        if (error.fatal) throw error;
      }
    }
    return [...objects].map(([name, kind]) => ({ name, kind, columns: [], approxRows: null }));
  });
}

function where(filter) {
  if (!filter) return "";
  const col = ident(filter.col);
  const op = filter.op;
  if (op === "isnull" || op === "notnull") return ` WHERE ${col} IS ${op === "notnull" ? "NOT " : ""}NULL`;
  // Hex encoding avoids dependence on the FE's backslash escape mode.
  const value = `CAST(UNHEX('${Buffer.from(String(filter.val)).toString("hex")}') AS STRING)`;
  if (op === "contains" || op === "starts") {
    return ` WHERE INSTR(LOWER(CAST(${col} AS STRING)), LOWER(${value})) ${op === "starts" ? "= 1" : "> 0"}`;
  }
  const ops = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
  if (!Object.hasOwn(ops, op)) throw new Error("Unknown filter.");
  return ` WHERE ${col} ${ops[op]} ${value}`;
}

export function readTable(dsn, catalog, { schema, table, offset, limit, order, desc, filter }) {
  return run(dsn, async execute => {
    await selectCatalog(execute, catalog);
    const full = `${ident(schema)}.${ident(table)}`;
    const fields = await execute(`DESC ${full}`);
    const columnMeta = fields.map(([name, type, nullable, key, defaultValue, extra]) => ({
      name, type, nullable: /^yes$/i.test(nullable), key: /^(true|yes|pri)$/i.test(key), defaultValue, extra,
    }));
    const columns = columnMeta.map(c => c.name);
    if ([order, filter?.col].some(col => col && !columns.includes(col))) throw new Error("Unknown Doris column.");
    limit = Math.max(1, Math.min(500, Math.trunc(limit)));
    offset = Math.max(0, Math.trunc(offset));
    const sort = order ? ` ORDER BY ${ident(order)} ${desc ? "DESC" : "ASC"}` : "";
    const sql = `SELECT * FROM ${full}${where(filter)}${sort} LIMIT ${limit + 1} OFFSET ${offset}`;
    let rows;
    try {
      rows = await execute(sql);
    } catch (error) {
      // A failing view or an unavailable external backend should not hide its structure.
      return { columns, columnMeta, readOnly: true, previewError: error.message, rows: [], rowCount: 0, offset, limit, order: order || "", desc };
    }
    const more = rows.length > limit;
    if (more) rows.pop();
    return { rows, columns, columnMeta, readOnly: true, pk: null, order: order || "", desc,
      rowCount: rows.length, total: more ? null : offset + rows.length, offset, limit };
  });
}

// A conservative console guard, not an authorization boundary. Use a SELECT-only Doris account.
export function readSql(text) {
  const sql = text.trim().replace(/;$/, "");
  const tokens = sql.replace(/^show\s+create\s+/i, "SHOW ").replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`/g, " ");
  if (!/^(?:select|with|desc|describe|show|explain)\b/i.test(sql) ||
      /\\/.test(sql) || /['"`;#]|--|\/\*|\b(?:insert|update|delete|create|drop|alter|truncate|replace\s+into|into|export|load|grant|revoke|call)\b/i.test(tokens)) {
    throw new Error("Doris is read-only. Use one SELECT, WITH, SHOW, DESC or EXPLAIN without comments or backslash escapes.");
  }
  return sql;
}

export function query(dsn, catalog, schema, text, limit) {
  const sql = readSql(text);
  return run(dsn, async (execute, client, database) => {
    await selectCatalog(execute, catalog);
    const db = schema || (!catalog || catalog === "internal" ? database : "");
    if (db) await execute(`USE ${ident(db)}`);
    // mysql2's query timeout can outlive a cancelled stream and emit an
    // unhandled error. Own the deadline and cancel it on every exit path.
    const stream = client.connection.query(sql).stream();
    const timer = setTimeout(() => stream.destroy(new Error("Doris query timed out.")), 15000);
    client.connection.once("error", error => stream.destroy(error));
    let columns = [];
    stream.on("fields", fields => { columns = (fields ?? []).map(f => f.name); });
    const rows = [];
    let truncated = false;
    try {
      for await (const row of stream) {
        if (rows.length === limit) { truncated = true; break; }
        rows.push(row);
      }
    } finally {
      clearTimeout(timer);
      // The connection is private to this request. Stop the socket before
      // mysql2 can resume a partial result after the iterator has closed.
      if (!stream.readableEnded) client.connection.stream.destroy();
    }
    return { columns, rows, rowCount: rows.length, truncated, command: "SELECT" };
  });
}
