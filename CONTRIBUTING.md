# Contributing

Thank you for helping improve Doris Explorer. For a bug report, include a
minimal example using synthetic data. For a large change, discuss the use case
in an issue first. See [SECURITY.md](SECURITY.md) for private reports.

## Set up the project

Fork this repository, clone your fork and run the commands below from its root.
Use Bun 1.3.14 (the bundle generator used in CI), Node.js 22 for the service
fixture, and Python 3.10+ for packaging. OpenChamber 2.5+ is needed for manual UI tests.

```bash
bun install --frozen-lockfile
bun run package
bun test
bunx openchamber-guest-check
```

Install the cloned directory in **Settings → Extensions**. After editing
`src/`, run `bun run build` and reload the extension. Use a separate
OpenChamber profile for development if your usual profile has real connections.

## Project layout

- `src/panel/` contains the panel interface.
- `src/service/` contains the local HTTP service and database drivers, including `doris.js`.
- `scripts/build.ts` produces the generated bundles.
- `test/` contains automated tests.
- `demo/` and `compose.yaml` provide an optional local integration environment.
- `docs/` contains guides and screenshots.

Edit sources, not the generated `panel/main.js`, `service/main.js` or
`THIRD_PARTY_NOTICES.txt`. Commit regenerated files with the change so that
installs from Git work. Keep `dist/` out of Git.

## Before opening a pull request

1. Run the setup commands above. CI verifies that the generated files match the source.
2. Test the affected workflow in OpenChamber when practical.
3. Add or update tests for driver and service changes.
4. Update documentation for user-visible behavior, limitations, DSN formats, or installation changes.
5. Keep screenshots free of real credentials, private hostnames, and sensitive data.

## Testing database changes

`test/doris.test.js` starts a loopback MySQL protocol fixture and a separate
Node process running the service bundle. It does not use a real Doris server.
For changes to dialect-specific SQL, also test on a disposable Doris database
when available. Check catalog switching, a table and a view, DDL, filtered
pagination, and `EXPLAIN`. Report the server version and any untested paths.

For PostgreSQL, MongoDB or Redis changes, run the optional [demo stack](docs/demo.md):

```bash
docker compose up -d --wait
./demo/seed-valkey.sh
DEMO_INTEGRATION=1 bun test test/demo-integration.test.js
MONGO_LIVE_TEST=1 bun test test/mongo.test.js
```

The MongoDB live tests additionally verify BSON type-only conflict detection against the running demo server. Integration tests create uniquely named temporary records, documents, collections, and keys, then clean them up. Preserve the editing invariants: PostgreSQL batches are transactional; MongoDB uses canonical Extended JSON and optimistic original BSON type-and-value checks; Redis/Valkey uses operation-specific atomic guards, preserves TTL, and never writes clipped display data. Scoped JavaScript `Code` is a deliberate fail-closed exception: guarded edits of that field and guarded replacement/deletion of containing documents return 400 because MongoDB cannot inspect its scope atomically.

## Security and credentials

Never commit real DSNs, passwords, access tokens, database dumps, or production data. Use the demo stack or disposable local credentials for development and screenshots.

Please describe the behavior changed, how it was verified, and any remaining limitations in your pull request.

## Maintainers

See [Release process](docs/releasing.md) for packaging and publishing. The
repository uses the [MIT license](LICENSE); contributions are provided under
the same terms.
