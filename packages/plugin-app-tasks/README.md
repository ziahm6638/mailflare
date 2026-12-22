# Tasks for Mailflare

Use the full Docker build. The bundled Tasks app appears at `/tasks` alongside Calendar and Drive. To develop locally, run `MAILFLARE_PLUGINS_PRESET=full npm run db:bundle` before checking types or running `node --test tests/app-routes.test.mjs`.

Choose New task and type a list name to create a list. Click a task to edit, move or delete it. Empty lists disappear. Dates use the device's local calendar. Use Refresh to pick up edits from other devices. A stale edit is rejected.

Each login owns its tasks. Lists organise tasks within one account and confer no access rights. Data lives in the existing `plugin_records` table. There is no dependency on an external task service.

## Calls in this fork

Before selecting Jitsi in Admin → System → Calls, set `JITSI_DOMAIN` to the bare hostname of a private HTTPS Jitsi server. Set a random `JITSI_SECRET` for room names. The server must be reachable by every joining browser. Enforce network access at the Jitsi server. A private room name alone does not control access. The app rejects missing host configuration and links that fall back to the public Jitsi service.
