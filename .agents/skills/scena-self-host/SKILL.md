---
name: scena-self-host
description: Install and verify an authenticated Scena instance on an operator's server with Compose, Google or generic OIDC, and isolated previews.
---

Use the [authenticated hosting guide](../../../docs/misc/howto-authenticated-hosting.md)
for exact commands. Record the host, app origin, preview origin, provider ID,
Scena version, data volume, and the checks that passed. Keep credentials out of
the report.

1. Inspect the target host for Docker Compose, persistent storage, and the
   proxy or private ingress. Use a dedicated volume. Preserve existing
   Scena deployments.
2. Verify the app and preview origins are distinct. Confirm the intended
   clients can resolve both and trust their certificates. Route both through
   the proxy and keep the backend closed to direct client access.
3. Prepare the provider configuration and exact callback. The operator
   registers or updates the OAuth client in the provider console and
   places the secret in the mounted file.
4. Start the reference services and verify startup and health on both
   hosts. Bootstrap the administrator, create the organization, and
   publish a test artifact with the CLI.
5. Test sign-in from the browser and CLI, then verify access as a separate
   reviewer. Remove the reviewer's grant and check effective access.
6. Take a backup and rehearse restore on separate storage. Check the exact
   production volume and routing change with the operator before applying
   the migration or opening public ingress.
