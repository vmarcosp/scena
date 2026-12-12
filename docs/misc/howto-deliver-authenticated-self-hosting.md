# Deliver authenticated self-hosting with Forge

One orchestrator owns the five Forges. Each Forge produces a green,
mergeable PR with a review and evidence from its current base.
Use the [product RFC](../product/self-hosting-design.md),
[security RFC](../architecture/rfc/0002-hosted-security.md), and
[prototypes](../product/self-hosting-prototypes/readme.md) as the contract.

## PRs and acceptance

| PR | Forge | Scope and evidence |
| --- | --- | --- |
| 1. Contract and baseline | `lite review=medium` | Version the RFCs, ADRs, approved journeys, and a route-to-permission inventory. Rebuild the native reference from a clean checkout. Run the existing local and hosted regression suite. Run Tailscale coverage when the host has Tailscale. |
| 2. Identity and upgrade | `heavy impl=medium fix=medium` | Add the explicit authenticated mode, protected storage migration and restore, bootstrap, OIDC, browser sessions, and CLI sign-in. Run the [internal login QA](howto-test-hosted-login.md). Verify preserved IDs, revision bytes, history, and attribution. Restored credentials expire, and the old binary refuses the upgraded database. Keep authenticated artifact routes closed until PR 3. |
| 3. Private collaboration | `heavy plan=high impl=medium fix=medium qa=high` | Apply the server policy across the route inventory. Implement organizations, roles, grants, requests, invitations, credential scopes, preview tickets, observations, SSE and revocation. Cover cross-organization isolation, transactional grant writes, denied action paths, concurrent redemption and revocation during live browser and CLI sessions. |
| 4. Review interface | `standard impl=medium qa=medium` | Connect Margin login, the review access states and management controls to server capabilities. Verify mobile and desktop flows, named invitees, multi-select across searches, requests, and a manager without Editor. Run separate browser sessions for the requester and manager. |
| 5. Public delivery | `heavy impl=medium fix=medium qa=high` | Add a pinned public revision and withdrawal, release docs and the self-hosting skill. Verify publication A while internal B advances. Run a clean Compose install and restore outside development, with Google, a generic issuer, two HTTPS origins and live revocation. Capture the exact release evidence. |

The current hosted mode stays available on a trusted private network.
Authenticated mode requires valid configuration and denies unfinished routes.
Dashboard and reply notifications have their own [backlog items](../../BACKLOG.md).

## Orchestrate the PRs

1. Prepare each PR in a worktree. Keep one writer per worktree. Carry forward
   the prior SHA, accepted interface, executed commands and results.
2. Merge in order. When an earlier merge is pending, use its reviewed branch
   as a stacked base. Retarget and rerun integration checks against the actual
   merged revision. UI fixtures and the operator documentation can advance in
   parallel. Coordinate tests that share a browser, profile, or port.
3. Use the normal Forge plan, implement, review, fix and QA cycle at each
   preset. Run an independent cross-PR review after private collaboration and
   the UI are integrated. Assign every finding to the PR that owns the behavior.
4. Record PR, head SHA, dependency SHA, checks, and remaining release
   evidence. The existing release workflow only triggers for selected paths.
   Run the verification commands and record their outputs on the exact PR head
   whenever the workflow does not cover it.
5. Once the checks pass, hand off production migration and opening ingress
   for explicit operator approval. Use an isolated pilot environment up to
   that point.

## Verification commands

From the repository root, prepare the web dependencies, build the embedded
frontend, and verify the Rust crate. Use the repository's normal browser
installation and test commands.

```sh
npm --prefix web ci
npm --prefix web run typecheck
npm --prefix web run build
cargo test --locked
cargo build --locked --target-dir target
npm --prefix web exec -- playwright install chromium
npm --prefix web run test:e2e
```

Run `SCENA_TEST_TAILNET=1 npm --prefix web run test:e2e` when connected to
Tailscale. Run each added login or permission integration check with the
versioned test fixture in the owning PR. See the
[development guide](howto-develop-and-test.md).
