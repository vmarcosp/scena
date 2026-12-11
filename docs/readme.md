# Scena documentation

| Document | What it covers |
| --- | --- |
| [Installation and updates](misc/howto-install.md) | Binary and skill installation, destinations, requirements, and Linux archives. |
| [Local review guide](misc/howto-local-review.md) | Profiles, artifact constraints, thread references, and portability checks. |
| [Hosted review guide](misc/howto-hosted-review.md) | Private-network hosted server, separate preview origin, Docker build, and remote CLI. |
| [Development and QA](misc/howto-develop-and-test.md) | Checkout skills, browser smoke tests, Rust tests, and QA cleanup. |
| [Product vision](product/vision.md) · [Interactive vision](product/vision.html) | Local review, tunnel invites, and publishing to an instance you run. |
| [Roadmap](product/roadmap.md) | Local and hosted reviews, team sign-in, and review transfer. |
| [Local review requirements](delivery/local-review/requirements.md) | The author’s full journey, scope, and release checks. |
| [Local review implementation](delivery/local-review/implementation.md) | What shipped, how to run it, and what passed verification. |
| [Local review design](delivery/local-review/design.md) | Initial commands, boundaries, data, and implementation slices. |
| [Artifact authoring](product/artifact-authoring.md) | The two starters, what authors can change, and what the Scena skill teaches. |
| [Brandbook](brand/readme.md) · [Interactive brandbook](brand/brandbook.html) | Approved artwork, light and dark variants, and usage guidance. |
| [Review interface](product/review-ui.md) | Margin, theme preferences, Inspect, Inbox, and pins. |
| [Margin prototype](design/review-directions.html) | Approved direction with light and dark examples. |
| [Neutral Inbox prototype](design/neutral-inbox/readme.md) | Runnable reference for the original Inbox layout. |
| [Neutral Inbox implementation](design/neutral-inbox/implementation-plan.md) | Delivery plan, runtime contracts, and verification for the approved design. |
| [Neutral Inbox follow-ups](design/neutral-inbox/review-follow-ups.md) | Attribution, Inspect targeting, reply controls, and reader resolution. |
| [Architecture](architecture/readme.md) | The stack, preview boundary, comment anchors, and the three deployment modes. |
| [Architecture decisions](architecture/adr/readme.md) | Accepted decisions and the reasoning behind them. |

The [interactive architecture proposal](architecture/index.html) gives a shorter walkthrough for browsing on a phone.

The [color studies](architecture/visual/index.html) and [review mockups](architecture/visual/mockups.html) record the palette comparison for the original local release. They open with Linen.

To use Impeccable in Codex, install the project skill from the repository root.

```sh
npx --yes impeccable@4.13.2 install --yes --providers=codex --scope=project --no-hooks
```

The local skill reads [PRODUCT.md](../PRODUCT.md) and [DESIGN.md](../DESIGN.md).
