# Releasing Doris Explorer

Before the first public release, enable GitHub private vulnerability reporting
under the repository's security settings. Use a repository you maintain as
`origin`; the original Database Explorer repository is `upstream`.

1. Update `version` in `package.json` and summarize the changes in
   `CHANGELOG.md`. Use a new version for each published package.
2. From a clean checkout with the [documented toolchain](../CONTRIBUTING.md),
   run `bun install --frozen-lockfile`, `bun run package`, `bun test` and
   `bunx openchamber-guest-check`. Review changes to the bundles and notices.
   The Redis and Postgres.js packages omit their license files. On upgrades,
   refresh `scripts/licenses/` from the matching upstream tags and update
   the filenames in `scripts/package.py`.
3. Commit the source, lockfile, generated bundles and notices. Wait for CI
   to pass on the intended release commit. Download its **extension** artifact
   and unpack the outer Actions archive.
4. Check the checksum with `sha256sum -c openchamber-doris-explorer-<version>.zip.sha256`
   from the artifact directory. Install the inner ZIP on a fresh OpenChamber
   profile and verify that connections and history start empty. Test against a
   disposable Doris instance and record the version used.
5. Create a GitHub release tagged `v<version>` at that commit. Attach the
   extension ZIP and `.sha256` file and include the changelog entry. Do not
   use GitHub's automatically generated source archive as the installer.

The workflow builds and checks artifacts. Publishing a release is manual.
