# Doris Explorer for OpenChamber

Requires OpenChamber 2.5.0 or newer on desktop or web. No separate driver,
Node.js installation or build step is required.

1. Open **Settings → Extensions**, choose the ZIP file and select **Add**.
2. Allow **Run a local service**. This runs the database client on the machine
   hosting OpenChamber, which must be able to reach your Doris frontend.
3. Open **Doris Explorer** on the panel rail. Select **Add connection → Apache Doris**.
4. Give the connection a name and enter your own URL, for example
   `doris://reader:password@fe.example.com:9030/analytics`. URL-encode special
   characters in the username and password. Omit `/analytics` if you don't
   need a default database. Append `?ssl=true` to use verified TLS.
5. Choose **Test and add**. Pick a catalog and expand a database to load its
   tables and views. Search covers databases and objects already loaded.

Use a SELECT-only Doris account. The SQL console accepts a single read query,
without comments or backslash escapes, and shows up to 200 rows. Database
permissions enforce access. The other engines inherited from Database Explorer
support writes.

**Structure** shows columns, keys and DDL. Use **Schema → chat** or
**Results → chat** to append data to the current chat draft for review.

Connections (including passwords) and SQL history are saved as plain text in
`~/.config/openchamber/doris-explorer/` on the OpenChamber host. People sharing
the same host account and service can share these connections.

To upgrade, add the newer ZIP through Settings → Extensions on the same host.
ZIP installs do not automatically fetch updates.

Based on [Database Explorer v1.3.0 by DeoEsor](https://github.com/DeoEsor/openchamber-database-explorer/tree/a4006b97f44940b7c38fb5adef6bfa93d5cce9eb).
This independent fork adds Apache Doris support and uses a separate data directory.
See LICENSE and THIRD_PARTY_NOTICES.txt for redistribution terms.
