# Installation

Scena runs on macOS 11+ and Linux with glibc 2.35+ on ARM64 and x86-64. You need Bash, curl, tar, and either shasum or sha256sum.

## CLI and skill

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash -s -- --with-skill
```

This replaces the Scena skill and both HTML starters in `~/.agents/skills/scena`, including local edits. Restart your agent and ask it to open your first Scena review. Tell it if others need to open the link. You can also run `scena start` to choose in a terminal.

## CLI only

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
```

This leaves all skills and symlinks untouched. If a skill manager owns your installation, use it for updates.

To install just the skill, run `npx skills add vmarcosp/scena --skill scena` and select your agent. Restart it and ask it to open a sample Scena review. The skill guides your agent through installing the CLI, choosing who can connect and opening the first review.

## Server operator skill

The Scena skill can guide your first deployment. Install the optional operator skill for deployment checks, maintenance, and recovery.

```sh
npx skills add vmarcosp/scena --skill scena-self-host
```

Restart the agent and follow [Deploy Scena](/docs/deploy/). The installer’s `--with-skill` option updates only the main Scena skill.

## Check the installation

The [installer](https://github.com/vmarcosp/scena/blob/main/install.sh) verifies the release checksum and writes the binary to `~/.local/bin`. Add that directory to `PATH` if your shell can't find Scena.

```sh
scena --version
```

[Start your first review](/docs/quickstart/), [change the install location](/docs/configuration/#installer), or [update Scena](/docs/update/).
