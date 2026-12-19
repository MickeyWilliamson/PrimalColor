# Human playtesting

## Record your own matches

Open title Settings. Tap the Settings heading five times, open **Playtest log**, then switch **Record my matches** on. The switch persists per browser and origin. When recording is on the log remains accessible from title Settings. Changing Cloudflare preview URLs, using another device or clearing browser storage means a separate local history.

Play normally or select an arena, difficulty and mode, then choose **Tower Workshop → Apply to tests → Test arena**. Regular Play ignores Workshop changes. Workshop rematches preserve the profile. Workshop tests do not save stars, unlocks or shared victory links. Balance Lab and Builder tests use the selected profile until reload.

Open the log again and expand a match for its territory chart, powers, tower breakdown and events. Filter before exporting JSON. The local file includes test settings and local solo seeds. Keep real reports private. The last 150 reports fit subject to browser storage. Oldest nonqueued reports roll off first. Export before clearing. Turning recording off keeps history and cancels pending sends. Clearing the log leaves game progress alone. Abrupt process termination can prevent the last report from being saved.

## Experiments

| Friendly orders | Rally | Manual |
| --- | --- | --- |
| Unlimited | Unrestricted | Unrestricted |
| Cap rallies | Production cap | Unrestricted |
| Cap both | Production cap | Production cap |
| Reserve | Production cap | Up to 125%, rounded up |

In limited tests, inbound allies reserve slots. Production and purple siphon rewards cannot fill reserved slots. Unsent troops remain home. Rallies stay connected and retry on their normal interval. Limits apply equally to all factions. They govern friendly transfers. An attack can still leave an oversized garrison after capture. Nothing destroys troops on ownership changes. Tower identity uses Cap rallies by default. Start by comparing Unlimited and Cap rallies with the same tower numbers and arena. In the Lab leave Shift off for a clean comparison.

## What the numbers mean

- Only completed results enter win rates and average duration. Abandonment and restart are separate. Attempts count consecutive recorded tries until a win for the same arena, mode, difficulty, build, source and profile settings. Daily also requires the same seed. Builder reports group custom maps together. Best is relative to retained log history.
- Solo, Daily, sandbox, developer override, Workshop, Builder and online are separate filters. Online stores a local result only. No tutorials or AI-only simulations. The online hosts and guests do not expose identical events.
- All detailed statistics follow the local player's perspective except global clashes and the longest gap between any two captures. Times are simulation seconds. Tower ownership, peak garrison, tier, territory, zone exposure and rally durations are sampled approximately four times a second plus captures. Durations across towers can exceed match time. Time over cap counts strictly greater than the production cap.
- An attack is a source launch against an enemy tower. The first move includes neutral expansion. A counterattack targets a tower that launched against you in the last eight seconds. A push groups launches against one enemy target for up to 12 seconds. Capturing the target in that window converts it. Unfinished windows are excluded. These indicators cannot establish causality.
- Tower IDs are zero-based in JSON, one-based in the UI. Starting ownership is 0 neutral, 1 yours or 2 opponent. Tower kind follows Forge, Prism, Bastion, Mortar starting at zero. History samples contain time, your tower count, strongest opponent tower count, stationed troops and owned Prisms. Timeline entries contain seconds, event, source, target and amount. Missing indices and unreached first-event times use −1. Keep up to 120 events and 120 territory samples at ten-second intervals. Totals continue afterward. This is a match summary, not a replay.
- Held back counts attempted troop transfers, including repeated rally retries. Peak armies and the first pair of Prisms by 60 seconds are signals to compare against arena, spawn and difficulty. The Lab also exports all starting tower indices and all-faction garrison metrics. A first pair late in a winning match is particularly susceptible to selection bias.

## Optional private Cloudflare sync

The local feature works without server configuration. No cloud credentials belong in source control. This is for invited playtesters. A public rollout needs a separate privacy, access and abuse review.

1. Create an isolated [Cloudflare D1 database](https://developers.cloudflare.com/d1/get-started/) and apply [the schema](../migrations/0001_playtests.sql) in its SQL console. Use separate staging and production databases.
2. With the correct database ID, include these top-level properties in the Worker's [Wrangler config](../wrangler.jsonc). Keep existing assets and any unrelated triggers. Substitute the actual game hostname without protocol or path. Restrict the binding and secrets to trusted deployments. Never give untrusted PR previews access to production bindings.

```json
{
  "d1_databases": [
    {"binding":"PLAYTEST_DB","database_name":"primal-playtests","database_id":"REPLACE_WITH_DATABASE_ID"}
  ],
  "vars": {"PLAYTEST_HOST":"REPLACE_WITH_GAME_HOSTNAME"},
  "triggers": {"crons":["17 4 * * *"]}
}
```

3. Use Cloudflare [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) to set two independently generated random codes of 32–128 ASCII characters. Keep PLAYTEST_READ private to the owner. Give invited testers only PLAYTEST_WRITE. Use neither the Cloudflare account credential nor the GitHub feedback token. Set request rate limits for /api/playtests on the chosen host. Rotate WRITE to revoke invites. Review [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) after deployment.
4. On the trusted host open **Private sync** and opt in to sharing with the write code. Codes stay in tab memory until reload. Only new non-online reports and previously queued sends are eligible. Offline retries run on reconnect or every minute while the tab is open. After reload re-enter the invite to resume. Uploaded data excludes raw seeds, custom map text, usernames, chat and room codes. Match IDs deduplicate retries. Numeric tuning order is defined in [matchStats.js](../src/dev/matchStats.js).
5. Test one short match on staging. Use the owner code under **View cloud** to check its result, export and timing. Check the write code cannot read reports, a wrong code fails and another hostname cannot upload. The view shows the latest 500 reports. The API hides records after 90 days and scheduled cleanup plus new uploads remove expired rows. To delete a particular uploaded report early, locate its ID in an export and remove that row from D1. Clearing the local log cannot erase server copies. Cloudflare platform logs and backups have their own retention controls.
