# Security policy

Security fixes target the latest release. If you use a Git installation,
include the commit ID when reporting a problem.

## Report privately

Use **Security → Report a vulnerability** in this repository when available.
If private reporting is unavailable, open an issue asking for a private contact
without describing the problem. Do not post sensitive details in issues or pull
requests. Include the affected version, platform, impact and a minimal example
using synthetic data. Omit credentials, internal hostnames and actual query results.

## Operating the extension

- Installing the extension authorizes a local service on the OpenChamber host.
  Use a trusted installation source and a dedicated database account.
- The Doris console is designed for read queries. Enforce read-only access
  with database permissions. Other drivers can write data.
- For Doris, use `?ssl=true` to enable TLS with certificate verification.
- Connection URLs and recent SQL are stored unencrypted in
  `~/.config/openchamber/doris-explorer/` by default. Treat users sharing the
  same service and profile as sharing its database access. Use separate host
  accounts or instances where access must be isolated.
- Review chat drafts and exports before sharing. Remove private data from
  screenshots, logs and SQL examples.
