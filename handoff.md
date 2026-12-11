# Scena handoff

## Current state

- PR #14 adds private-network hosted reviews to the same binary. The app and preview use separate origins. Each SQLite store records its mode and rejects the other mode.
- The hosted CLI can publish a portable HTML file, update the same review, and export the current HTML. The instance keeps the conversation between publications.
- The local commands, tunnel invites, and `scena update` remain available. See the [installation guide](docs/misc/howto-install.md) and [hosted review guide](docs/misc/howto-hosted-review.md).

## Product decisions

- The author keeps the editable HTML. A tunnel exposes the review on the author's machine. Publishing creates or updates a review on the chosen server.
- Transferring a local review is a one-time handoff. The server receives the conversation and referenced versions. Later publications update the same link and preserve the threads.
- The operator chooses the identity provider. The team workflow uses the CLI and browser. Optional MCP tools can follow.

## Resume here

- Read the [product vision](docs/product/vision.md) or open the [interactive Scena artifact](docs/product/vision.html). The [roadmap](docs/product/roadmap.md) starts the next hosted milestone with team sign-in, permissions, and a saved CLI connection.
- Run local and hosted checks from the [development guide](docs/misc/howto-develop-and-test.md) and [hosted review guide](docs/misc/howto-hosted-review.md).
