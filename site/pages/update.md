# Update Scena

Update the CLI in place. The Scena skill follows the update path you used to install it.

## Update the binary

```sh
scena update
scena --version
```

The updater runs the GitHub installer, which verifies the release archive checksum before replacing the binary. It uses the current executable's directory by default. Set `SCENA_BIN_DIR` to select a different destination.

If your version predates `scena update`, run `scena stop` and repeat your original [installation command](/docs/install/).

## Reconnect after the update

A successful update restarts a running local Scena service for the current profile. Active previews disconnect and shared links need to be recreated. Your reviews and comments stay in the [profile](/docs/profiles/).

Set `review_id` to the ID from the original open command, then reopen it.

```sh
scena open --review "$review_id"
```

## Update the skill

If you use the Skills CLI, run `npx skills update`. If you installed the skill with the Scena installer, run the installer again with `--with-skill`. That option replaces the installed skill directory, including its two HTML starters and any local edits. Restart your agent afterward.

## Update a hosted server

`scena update` updates the CLI on this machine. For a server, [verify a backup and change the image](/docs/authenticated-hosting/#upgrade-back-up-or-restore). Keep the project name and volume. Update the optional `scena-self-host` skill through its skill manager.
