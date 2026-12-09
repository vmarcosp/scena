# Scena

*Create, review, and own your artifacts with any coding agent.*

Scena lets you review interactive HTML artifacts with your coding agent. Open a page,
comment on an element or passage, and give the agent the thread reference to work from.
Your artifact stays a portable file you can open outside Scena.

Scena is experimental. Commands, storage formats, and the review interface may change.

## Install or update

Requires Git, Rust 1.98+, Node.js 22.12+, npm, and a C toolchain.
Builds locally on Linux and macOS, on x86-64 and ARM64 (Apple silicon).
Linux x86-64 is tested; native macOS and ARM64 validation remains pending.

Install the binary and global agent skill together:

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash -s -- --with-skill
```

Or install the binary, then choose your agent and skill scope with `npx skills`:

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
npx skills add vmarcosp/scena --skill scena
```

The binary goes in `~/.local/bin`. With `--with-skill`, the skill goes in
`~/.agents/skills/scena`. Add `~/.local/bin` to `PATH` if prompted.

```sh
scena update
```

The update replaces the binary and restarts Scena if it is running in the current profile.
This interrupts open previews. Reopen reviews after the update.
Manage skill updates separately. See the [installation guide](docs/misc/howto-install.md#update).

## Use

Restart your agent after installing the skill. Ask it to use the Scena skill to
create or review an artifact. You can also open an existing file:

```sh
scena open ./proposal.html
```

The agent opens the Scena review preview in the browser by default. The command
also launches your desktop browser. Use `--no-browser` when you need only the launcher link.
Leave comments, then give your agent the full `review/thread` reference copied from a thread.

[Installation options](docs/misc/howto-install.md) ·
[Local review guide](docs/misc/howto-local-review.md) ·
[Documentation](docs/readme.md)

## License

[MIT](LICENSE).
