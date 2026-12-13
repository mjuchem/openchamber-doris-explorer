import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mysql from "mysql2";
import { readSql } from "../src/service/doris.js";

test("Doris console allows inspection and rejects writes", () => {
  expect(readSql("SHOW CREATE TABLE `update`;")).toBe("SHOW CREATE TABLE `update`");
  expect(readSql("SELECT 'a;b'")).toBe("SELECT 'a;b'");
  for (const sql of ["DELETE FROM t", "SELECT 1; SELECT 2", "WITH q AS (SELECT 1) INSERT INTO t SELECT * FROM q",
    "SELECT * FROM t INTO OUTFILE 'file'", "EXPLAIN UPDATE t SET a=1"]) {
    expect(() => readSql(sql)).toThrow("read-only");
  }
});

test("built service browses a Doris wire fixture and caps SQL results", async () => {
  const server = mysql.createServer();
  const statements = [];
  server.on("connection", peer => {
    peer.on("error", error => { if (error.code !== "PROTOCOL_CONNECTION_LOST") console.error(error); });
    peer.stream.prependListener("data", packet => { if (packet[3] === 0) peer.sequenceId = 0; });
    peer.serverHandshake({ protocolVersion: 10, serverVersion: "5.7.99", connectionId: 1,
      statusFlags: 2, characterSet: 45, capabilityFlags: 0x88201 });
    peer.on("query", sql => {
      statements.push(sql);
      const send = (names, rows) => {
        peer.writeColumns(names.map(name => ({ catalog: "def", schema: "", table: "", orgTable: "", orgName: name, name, characterSet: 45, columnType: 253, columnLength: 100 })));
        for (const row of rows) peer.writeTextRow(row);
        // For the slow fixture, leave the result open until the client
        // cancels it. Receiving EOF would clear mysql2's timer normally.
        if (sql !== "SELECT * FROM slow_orders") peer.writeEof();
      };
      if (/^(SWITCH|USE) /.test(sql)) return peer.writeOk();
      if (sql === "SHOW CATALOGS") return send(["id", "name"], [["0", "internal"], ["1", "lake"]]);
      if (sql === "SHOW DATABASES") return send(["Database"], [["sales"]]);
      if (sql === "SHOW FULL TABLES FROM `sales`") return send(["name", "type"], [["orders", "BASE TABLE"], ["daily", "VIEW"]]);
      if (sql.startsWith("SELECT Name FROM mvs")) return send(["Name"], [["summary"]]);
      if (sql === "DESC `sales`.`orders`") return send(["Field", "Type", "Null", "Key"], [["id", "BIGINT", "No", "true"]]);
      if (sql.startsWith("SELECT * FROM")) return send(["id"], [["42"], ["43"]]);
      peer.writeError({ code: 1064, message: `Unexpected SQL: ${sql}` });
    });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const dir = mkdtempSync(join(tmpdir(), "doris-test-"));
  const service = spawn("node", [process.env.DORIS_TEST_BUNDLE || "service/main.js"], { env: {
    ...process.env, OPENCHAMBER_SERVICE_PORT: "0", OPENCHAMBER_SERVICE_TOKEN: "fixture", OPENCHAMBER_DB_DATA_DIR: dir,
  }, stdio: ["ignore", "pipe", "inherit"] });
  try {
    const [line] = await once(service.stdout, "data");
    const base = "http://" + line.toString().trim().split(" ").at(-1);
    const request = async (path, data) => {
      const response = await fetch(base + path, { method: data ? "POST" : "GET",
        headers: { Authorization: "Bearer fixture" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return result;
    };
    expect((await request("/connections")).connections).toEqual([]);
    expect((await request("/history")).items).toEqual([]);
    const dsn = `doris://reader@127.0.0.1:${server._server.address().port}/sales`;
    await request("/connections", { name: "fixture", kind: "doris", dsn });
    expect(statements.slice(0, 3)).toEqual(["SHOW CATALOGS", "SWITCH `internal`", "SHOW DATABASES"]);
    expect((await request("/introspect?catalog=lake")).schemas[0].name).toBe("sales");
    expect(statements).toContain("SWITCH `lake`");
    const { tables } = await request("/doris/tables?catalog=internal&schema=sales");
    expect(tables.map(t => t.kind)).toEqual(["table", "view", "matview"]);
    const page = await request("/table?schema=sales&table=orders&limit=1&order=id&desc=1&filterCol=id&filterOp=gt&filterVal=1");
    expect(page.columnMeta[0].key).toBe(true);
    expect(page.rows).toEqual([["42"]]);
    expect(page.total).toBeNull();
    expect(statements.at(-1)).toContain("ORDER BY `id` DESC LIMIT 2 OFFSET 0");
    const result = await request("/query", { sql: "SELECT * FROM orders", limit: 1 });
    expect(result.columns).toEqual(["id"]);
    expect(result.truncated).toBe(true);
    expect(result.rows).toEqual([["42"]]);
    expect(statements.slice(-3)).toEqual(["SWITCH `internal`", "USE `sales`", "SELECT * FROM orders"]);

    // An orphaned timeout keeps Node alive after the result has been returned.
    // Let the process exit naturally rather than waiting for the 15s deadline.
    const probe = spawn("node", ["--input-type=module", "-e", `
      import { query } from "./src/service/doris.js";
      const result = await query(process.argv[1], "internal", "sales", "SELECT * FROM slow_orders", 1);
      if (!result.truncated || result.rows.length !== 1) process.exitCode = 1;
    `, dsn], { timeout: 3000, stdio: "inherit" });
    expect(await once(probe, "exit")).toEqual([0, null]);
  } finally {
    service.kill();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
