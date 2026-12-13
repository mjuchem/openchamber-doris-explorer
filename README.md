# Doris Explorer for OpenChamber

Browse Apache Doris catalogs, inspect table definitions and run read-only SQL
from an [OpenChamber](https://openchamber.dev/) panel. You can add a schema or
query result to a chat draft and review it before sending.

![Doris Explorer showing a sample orders table, catalog picker and database tree](docs/assets/doris-explorer.png)

## Install

Use OpenChamber **2.5.0 or newer** on desktop or web.

1. Open **Settings → Extensions**. Paste this repository's HTTPS URL, or choose
   an `openchamber-doris-explorer-<version>.zip` release package.
2. Choose **Add** and approve **Run a local service**. The service connects to
   databases from the machine running OpenChamber.
3. Open **Doris Explorer** on the panel rail. Select **Add connection → Apache Doris**,
   enter a name and a connection URL, then choose **Test and add**.

```text
doris://reader:password@fe.example.com:9030/analytics?ssl=true
```

Replace the example values with your own. Use a **SELECT-only account**.
The database path is optional. URL-encode special characters in credentials.
`?ssl=true` enables verified TLS; without it, the driver uses an unencrypted connection.

The repository includes built bundles. Users do not need to install a driver or build
from source. See the [installation guide](docs/INSTALL.md) and
[connection troubleshooting](docs/connections.md).

## Explore a database

- **Explorer:** Choose a catalog, expand a database and open a table or view.
  Databases load on demand. Search and autocomplete cover loaded objects.
- **Data:** Filter, sort and page through 100 rows at a time. Export the current
  page as CSV or JSON. Sort by a unique column for stable pagination.
- **Structure:** Inspect column types and keys. Open **DDL** for the key model
  and distribution, or **Partitions** for internal tables. Materialized view
  labels depend on server metadata and permissions.
- **SQL:** Run one statement with **Ctrl/⌘+Enter**, inspect an `EXPLAIN` plan
  or export results as CSV. The console shows up to 200 rows. Comments,
  backslash escapes and multi-statement scripts are unsupported.
- **Chat:** **Schema → chat** and **Results → chat** append to your draft.
  Check for sensitive data before sending.

The extension also supports PostgreSQL, MongoDB, Redis and Valkey. Those
drivers support editing. See the [engine guide](docs/connections.md) for
permissions and [demo stack](docs/demo.md) for sample data.

## Data storage

Connection URLs **including passwords** and SQL history are stored in plain
text under `~/.config/openchamber/doris-explorer/` on the OpenChamber host.
The service shares these settings across projects using that profile.
Database permissions enforce access. Read the [security policy](SECURITY.md)
before using a shared host or reporting a security issue.

## Development

Use Bun 1.3.14, Node.js 22 and Python 3.10+ from the repository root:

```bash
bun install --frozen-lockfile
bun run package
bun test
bunx openchamber-guest-check
```

`bun run package` builds both bundles and writes the ZIP and SHA-256 checksum
to `dist/`. The Doris tests use a local MySQL protocol fixture; no credentials
or running Doris cluster are needed. See [Contributing](CONTRIBUTING.md)
for development, optional integration tests and pull requests.

## License and attribution

An independent [MIT-licensed](LICENSE) fork of
[Database Explorer v1.3.0 by DeoEsor](https://github.com/DeoEsor/openchamber-database-explorer/tree/a4006b97f44940b7c38fb5adef6bfa93d5cce9eb).
This fork adds Apache Doris support, chat drafts and a separate settings
directory. See [third-party notices](THIRD_PARTY_NOTICES.txt) for bundled
dependencies. This project is not affiliated with the Apache Software Foundation
or the OpenChamber project.
