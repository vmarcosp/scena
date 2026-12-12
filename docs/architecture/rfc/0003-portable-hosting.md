# RFC 0003 — Portable hosting for one Scena server

**Status** Implementation and verification plan for authenticated hosting.

## What should an operator be able to do?

On a clean server, start from the release image and an OIDC web client.
Generate the two origins, register the callback, deploy once, and invite
a colleague to comment on a sample. Restart the container and restore a
snapshot on separate storage. The review and discussion must survive both.

The existing [identity](../adr/0010-hosted-oidc-and-sessions.md) and
[preview](../adr/0012-hosted-preview-and-publication.md) decisions still
apply. The private trusted server remains a separate, explicit choice.

## Contract

- Distribute one versioned image for Linux amd64 and arm64. Include a
  digest-pinned Compose bundle in the matching release. A release operator
  must verify anonymous pulls. An unpublished image can't serve as a quickstart.
- Run a single process as UID 568 with an exclusive local volume. Persist HTML,
  revisions, accounts and conversations together. Never infer consent to
  migrate a trusted store or replace an incomplete database.
- Forward both HTTPS names to the same process. Preserve Host, pass SSE
  through immediately and reject the app API on the preview origin.
  The operator can supply the proxy or use the included Caddy service.
- Keep credentials out of generated commands, plans and chat. The operator
  registers OAuth, stores the secret and redeems the first admin code.
  A CLI login is scoped to a specific app origin.
- Generate only by default. Starting services requires an explicit Compose
  deploy choice. Provider-specific configuration stays in recipe files.
  Fly.io and Portainer provisioning stays with their operators.
- Use the same commands and templates for the CLI, agent and docs. Make
  diagnostics read-only and report the individual checks in JSON.

## Why keep SQLite?

A dedicated volume already stores the entire review. This scope requires
neither a separate object store nor a remote database. In-process event
delivery and local locking still assume one server. PostgreSQL, Kubernetes,
multiple replicas and automatic failover each need separate validation.

## Acceptance checks

| Path | Evidence required |
| --- | --- |
| New install | Run setup without a checkout. Check file permissions, callback and both origins. Repeat against the same directory and verify refusal. |
| CLI, docs and agent | Follow the published steps on an empty profile. Record the time from prepared DNS and OAuth credentials to a rendered sample, aiming for under ten minutes. |
| Review | Sign in with and without an existing issuer session. Publish the first review, receive a comment without reloading, revoke access and verify the open tab. |
| Recovery | Verify a snapshot, restore elsewhere and repeat sign-in. Compare the review and thread. Old credentials must fail. |
| Release | Check the two native images, four CLI archives, checksums, provenance and SBOM. Test anonymous pulls before announcing a release. |
| Other hosts | Validate generated files offline. Claim live verification only after the full login and recovery flow on that platform. |

Use [the deployment guide](../../misc/howto-self-host.md) for current
verification status and [the QA guide](../../misc/howto-test-hosted-login.md)
for the isolated test issuer.
