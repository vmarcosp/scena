# Share a review

Keep a review on your machine and give someone a link while Scena runs. Use Tailscale for a device on your tailnet or an invite for a guest outside it.

## Open on another Tailscale device

Connect both devices to the same tailnet. Set `review_id` to the ID printed by `scena open`.

```sh
scena tailnet "$review_id"
```

Open the DNS URL on the other device. Use the IP URL if the name fails to resolve. This link gives read access to devices that can reach the Tailscale port. Add `--write` to generate a private author link for commenting and replying. Keep its full URL, including the fragment, private.

## Invite a guest

Install `cloudflared` on the machine running Scena and make it available on `PATH`. Start a Quick Tunnel and create an invite for your review.

```sh
scena share "$review_id" --tunnel --name "Ana" --pin --ttl 7d
```

Send the full invite URL to Ana, including the fragment. If you use `--pin`, send the six-digit PIN separately. The invite allows her to read, comment, and reply under the name you assigned. The default lifetime is seven days.

Scena reuses the active tunnel when you create another invite for the same review. Quick Tunnels are for temporary reviews and have no uptime guarantee.

## End access

List invites to find the invite ID. Set `invite_id` to the ID you want to revoke.

```sh
scena share list "$review_id"
scena share revoke "$invite_id"
```

Run `scena share stop "$review_id"` to close the tunnel for everyone on that review. Stopping Scena disconnects its tunnels and Tailscale links. To keep a review online when your machine is off, [publish to a hosted instance](/docs/publishing/).
