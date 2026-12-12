# Authentication

Scena's access model depends on how you open the review. Local reviews use a private launcher for the author. Guest links use an invite. Hosted reviews rely on a trusted private network.

## Local access

Run `scena open` as the owner to open the browser with author access. The private launcher and the author URL fragment grant comment and reply access. Keep both with the author. A reader on the exact local review origin can also resolve or reopen a thread.

The local CLI verifies the owner service before making privileged requests. Keep the [profile](/docs/profiles/) private.

## Guest access

A Quick Tunnel invite applies to one review and expires after its configured lifetime. An optional PIN adds a separate step for the guest. Anyone who holds the full invite link can use it if they also have the PIN when required. Revoke the invite to invalidate access. See [sharing](/docs/sharing/).

On Tailscale, reachability gives read access to the exposed review. The private `--write` link gives author access and should stay with the author.

## Hosted access

Clients that can reach a hosted instance share permission to read, publish, comment, resolve threads, and download HTML. Restrict access to a trusted private network. See [self-hosting](/docs/self-hosting/).

Google sign-in and organization SSO are in development. The current hosted CLI uses the instance URL directly.

## Google and single sign-on

> **Preview.** [PR #25](https://github.com/vmarcosp/scena/pull/25) introduces authenticated hosting. The released trusted-network server does not enforce the roles below. Keep it on a trusted private network.

The authenticated deployment runs Scena behind Caddy. It uses two HTTPS origins, a dedicated SQLite volume, and an OpenID Connect provider. Google uses a provider preset. You can also configure your organization's OIDC issuer.

<!-- hosted -->

### Configure the provider

Use the [deployment guide for the preview](https://github.com/vmarcosp/scena/blob/efa6ed05b3cc4695f9e049a51b4e8d206a86c45f/docs/misc/howto-authenticated-hosting.md) with a matching CLI and server. Choose the Google or OIDC configuration in `deploy/authenticated/`. Store the client secret in a private mounted file.

Register the exact callback on the application host. For example, with the Google preset and an app at `reviews.example.org`, use `https://reviews.example.org/auth/callback/google`. For another provider, replace `google` with the configured provider ID.

### Sign in and publish

After the operator initializes the instance and bootstraps an administrator, connect the CLI to the application origin.

```sh
export SCENA_REMOTE=https://reviews.example.org
scena auth login
scena auth status
scena org list
```

Set `ORG_ID` to the target organization's ID, then publish as an editor.

```sh
scena publish ./proposal.html --organization "$ORG_ID"
```

### Grant access

In **Manage access**, assign Viewer, Commenter, or Editor. Permission to manage access is separate. Invitations and access requests let the owner check a reviewer's identity before granting access.

A public link points to the selected HTML revision. Publishing a new internal revision leaves that link pinned to the original version.
