# Changelog

## 1.4.1 — Unreleased

- Cancel capped query streams without leaving a delayed timeout behind.
- Explicitly select the internal catalog even when the account defaults to another one.
- Keep tabs and previews available after failed catalog changes and sorts.
- Clear previous results and chat actions when the database changes or a new query starts.
- Use the Doris Explorer name in the panel, service and error messages.
- Include dependency notices in Git installations as well as ZIP packages.
- Add contributor documentation and automated package checks.

## 1.4.0 — Initial Doris fork

- Browse internal and external catalogs, databases, tables and views.
- Inspect columns, keys, DDL and internal table partitions.
- Run read-only queries and `EXPLAIN`, filter previews and export results.
- Append schema metadata or query results to a chat draft.
- Store connections separately from the original Database Explorer.

Based on [Database Explorer 1.3.0](https://github.com/DeoEsor/openchamber-database-explorer/tree/a4006b97f44940b7c38fb5adef6bfa93d5cce9eb).
