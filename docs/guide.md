# Configure HOME OPS

[Back to the overview](../README.md) · [Starter catalog](../examples/starter.json) · [Complete example snapshot](../examples/telemetry.json)

## Persistent installation

Use the prebuilt image and Compose file from the [installation guide](../README.md#install-home-ops). Verify the image against its SHA-256 checksum before loading. The wizard appears on a new, empty workspace. Choose a theme and launcher style, then add a shortcut or select **Skip app**. Use **All apps → Edit apps** to make changes.

If port 8080 is busy, add `HOME_OPS_PORT=8081` to a local `.env` beside the Compose file and open `http://127.0.0.1:8081/`.

The installer uses a named volume, `home-ops-profile`, mounted at `/data`. Keep the Compose file and local environment settings. To back up the dashboard, stop it with `docker compose -f compose.install.yaml stop`, export the volume using Docker Desktop or your volume backup tool, then run `docker compose -f compose.install.yaml start`. Preserve the volume when replacing containers. Upgrade by loading the next image and running the matching Compose file with `up -d`. Keep the prior image and Compose file for rollback. Run only one server per profile.

Python setup stores the profile under `local/profiles`. Copy the directory with the server stopped. When upgrading a classic installation, preserve the catalog, profiles and command flags. To move browser-only settings to a server profile first, follow [Shared profile](#shared-profile) in classic mode before enabling `--setup`. Use the same profile directory and photo mode.

## Automatic health checks

Approve up to 32 exact HTTP or HTTPS links in `HOME_OPS_HEALTH_URLS`. Use addresses reachable from the dashboard server. In Docker, localhost means the container. Omit credentials, query parameters and fragments. The list is visible to dashboard users. Only approve endpoints safe to read repeatedly.

For the installer, put a line like this in a local `.env` beside the Compose file and run `docker compose -f compose.install.yaml up -d` from that directory.

```text
HOME_OPS_HEALTH_URLS=https://media.example.org/,https://photos.example.org/
```

With Python, set the environment variable before starting the server. Select a listed URL or enter it in the app editor. Save with **Done**. Classic catalog links also work. Browser-only shortcuts are invisible to the server. Remove a URL and recreate the container to stop checking it.

While the dashboard is open, matching saved links are checked about once a minute. A fresh telemetry entry for the same ID takes precedence. Checks use HEAD with a four-second socket timeout and retry with GET for 405 or 501. Redirects are never followed. Green means a response of 2xx, 3xx, 401 or 403. Amber indicates other HTTP errors. Red means the server could not connect, including TLS errors. These checks measure reachability. They cannot verify login, backup success or application contents. Select a status dot for details.

## Catalog

Start with the [starter file](../examples/starter.json) in `local/catalog.json`. The server reads it at startup. Restart the Python server and reload the browser after editing. Use `--port 8081` if 8080 is busy.

```json
{
  "hosts": [
    {"id": "local", "name": "Studio", "role": "Compute", "description": "Linux host", "icon": "cpu"}
  ],
  "groups": [
    {
      "category": "tools",
      "services": [
        {"id": "notes", "name": "Notes", "icon": "journal", "href": "https://example.org/"}
      ]
    }
  ]
}
```

- Keep IDs stable and unique within hosts and within apps. Use 1–48 letters, digits, hyphens or underscores. The included collector uses the host ID `local`.
- Choose `media`, `storage`, `admin` or `tools`. Each group contains a `services` array. See [the demo catalog](../examples/catalog.json) for all four.
- Choose a glyph from [registry.js](../src/registry.js). Supply a plain HTTP or HTTPS URL or omit `href` for a detail view. Only operator-approved links qualify for automatic checks.

## Launcher editor

The lock prevents accidental moves. Anyone using this browser profile can unlock the layout. On Overview or Applications, choose **All apps → Edit apps**. You can also hold a shortcut for half a second or right-click it and choose **Edit apps**. While unlocked, tap a category name to rename it or choose a new symbol. Use Position to reorder an item without dragging. Removing a category transfers its apps to the first remaining category. At least one category stays available.

Choose **Done** before switching pages. Cancel, Escape outside a dialog, changing sections or reloading discards unsaved edits. In browser-only mode, clearing site data removes custom shortcuts. Keep credentials and signed URLs out of the editor.

Catalog apps keep their original IDs, including after renaming or moving. Their health indicators still describe the original service check even if you change the shortcut URL. Shared shortcuts can use [automatic health checks](#automatic-health-checks). Removing a shortcut affects only this layout.

## Telemetry

Use **one writer** for `local/telemetry.json`. The Linux collector is optional. Stop it before using a custom producer. It samples every two seconds and refuses to replace a feed owned by a different producer. Use `python3 collect.py --once` for a single sample.

The collector measures CPU over the sampling interval, memory from available and total RAM, and disk usage on the root filesystem. Traffic sums non-loopback interfaces. Bridges and virtual devices can count the same traffic twice. This is host activity, not a measurement of your internet connection.

### A first custom report

With the collector stopped and a local catalog in place, run this from the repository root in a **new workspace**. It creates a snapshot only if the file does not exist.

```python
from datetime import datetime, timezone
from pathlib import Path
import json

now = datetime.now(timezone.utc).isoformat()
report = {
    "name": "Feed check",
    "label": "Received",
    "at": now,
    "icon": "clock",
    "tone": "info",
    "details": {"Source": "Manual test", "Purpose": "Check dashboard wiring"}
}
with Path("local/telemetry.json").open("x") as output:
    json.dump({"collectedAt": now, "reports": [report]}, output)
```

Select **Feed check** under Operations. After two minutes it disappears. This is the freshness guard at work. For continuous updates, write a temporary file beside the destination and replace it atomically as in [collect.py](../collect.py). Preserve the check time of each individual result. Omit expired checks even when other parts of the snapshot are fresh.

## Field reference

Inputs are JSON objects up to 1 MiB each. Only `collectedAt` is required for a live snapshot. Use ISO 8601 timestamps with UTC offsets. Missing files, future dates, and snapshots older than 120 seconds yield an empty feed. Demo mode bypasses the age check and always reads the bundled examples.

| Field | Value |
| --- | --- |
| `hosts` | Object keyed by host ID. Each entry can supply `status`, `availability`, `cpu`, `ram`, `disk` in percent, `uptime` in seconds, and `rx` and `tx` in bytes per second. |
| `apps` | Object keyed by app ID. Provide `status` and a short `source` identifying the check. |
| `network` | Optional `wan`, `dns`, `vpn`, `routing` checks with `label` and `status`. WAN latency is in milliseconds. Supply `rx`, `tx` and an oldest-first `history` array of rate pairs in bytes per second. |
| `storage`, `disks` | Volume rows contain `name`, `type`, `used` and `free` in bytes, plus `percent`. Disk checks contain `name`, `source` and `status`. |
| `backup` | Supply `status`, `lastRun`, `lastSuccess`, `retention` in sets, and `source`. Use `healthy` only after verification, `warn` for attention, or `bad` for failure. |
| `reports` | Array of cards with `name`, `label`, `icon`, `at`, `tone` and a flat `details` object. Tones include `good`, `info`, `warn` and `bad`. |
| `events` | Newest first. Include `at`, `type`, `title`, `detail`, `level` and an optional `current` flag for active alerts. Set `sources.activity` to true when a history feed is available. |
| `topRam`, `processHost` | Send up to five rows sorted by descending `rss` in bytes with `name` and CPU percent. Set `processHost` to a display label. |
| `processes` | Activity rows use `name`, `cpu` and `ram`. Both metrics are percentages. |

For app and host status, distinguish `running` (process observed), `reachable` (responded), and `healthy` (passed a health check). Other states include `degraded`, `down`, `offline`, `missing` and `unknown`. Missing data stays unavailable. The built-in Linux collector reports **running**. It performs no service, disk health or backup verification.

## Optional providers

The default wallpapers are generated locally. Use the following flags individually or together to permit outbound requests.

```sh
python3 server.py --weather --photos
```

- **Weather** enables city search and forecasts for up to five locations. Open-Meteo receives search terms and coordinates through the server.
- **Photos** fetches random wallpapers through Lorem Picsum and its image CDN. Remote providers see the server's outbound IP. Switch back to local artwork by restarting without this flag.

## About and updates

Open Settings and select the small info icon beside its title. About shows the version, creator credit and a link to GitHub releases. Select **Check now** to compare the installed version with GitHub and see the check time. This bypasses the automatic cache. Manual checks within 15 seconds share a result. Start the server with `--updates` to also compare versions when About opens. The server requests the latest stable tag from GitHub, caches a successful response for 15 minutes and never installs updates. Without this flag, the link is available without an automatic request.

## Shared profile

For an installation used by one person across browsers, run `python3 server.py --profile-dir local/profiles` with your local catalog. Add `--demo` to test with sample data. Start in the browser that already has your preferred layout. The first saved copy of each section initializes the profile. A browser with no saved choices leaves that section alone.

The profile shares theme, spacing, icon choices, launcher groups and order, shortcuts, saved weather locations and wallpaper. Other visible tabs check every ten seconds and on return. Finish editing or close the settings dialog to receive updates. If another browser saved the same section first, reload before editing again. The lock prevents accidental edits. **Everyone who can access this instance can read and edit the shared profile.** Keep it private. The server still listens on loopback by default. A second device can use an SSH local forward to the same loopback port.

The server stores `profile.json` and `wallpaper.bin` in separate subdirectories for demo and local workspaces and for studio and online backgrounds. Keep the directory outside version control. Docker users should bind a separate writable profile directory owned by the container user and pass its container path to `--profile-dir`. Keep the catalog mount read-only.

Daily rotates once per UTC day in shared mode. Fixed keeps the current image until Shuffle. Adjusting Window transparency overrides reduced transparency for panels and popovers. Reset follows the system preference again. Unlocked icons wiggle even with reduced motion, and locking stops the animation.

## Privacy

Keep this unauthenticated server bound to loopback. Other users or programs on the same machine may be able to read its API. Do not publish it directly to the internet.

The dashboard reads trusted input files. Nested data can reach the browser even if a field is hidden in the interface. Exclude credentials, signed links, tokens, command lines, private addresses and raw logs. Keep private files in `local/`. Git ignores that folder by default, which does not protect files you force-add or previously committed.

Preferences, saved cities and wallpaper data can persist in browser storage. Clear site data to reset them. For screenshots, use a fresh browser profile and launch with `--demo` alone. Review images before sharing.

## Docker Compose

From the extracted release folder, run `docker compose up --build -d`. Open [the demo](http://127.0.0.1:8080/) on the same machine. Stop it with `docker compose down`. The image builds from source with Python 3.13. No registry account is required.

### Use your own data on Linux

Run these commands as your normal user. Edit the copied catalog to replace the example app.

```sh
mkdir -p local
cp -n examples/starter.json local/catalog.json
export LOCAL_UID=$(id -u) LOCAL_GID=$(id -g)
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

The second file turns off demo mode, uses your numeric user and group IDs, and mounts the local folder read-only. Restart the dashboard after editing the catalog. Run `python3 collect.py` on the **Linux host** in a separate terminal for host readings. No Docker socket or privileged container is needed.

For a custom feed on Docker Desktop, set `LOCAL_UID` and `LOCAL_GID` to numeric IDs with read access to the mounted files, or use the native Python launcher. The bundled collector cannot read macOS or Windows host metrics.

Inside Docker the server listens on all container interfaces. Compose publishes only on `127.0.0.1:8080`. Keep the container on a trusted network and leave the port mapping intact. Avoid `--container` when running directly from Python.

### Verify the download

Download the ZIP and matching `.sha256` file from the release. In the download directory run `sha256sum -c home-ops-1.3.0.zip.sha256` on Linux, substituting your version. On macOS use `shasum -a 256` and on Windows use `Get-FileHash` on the ZIP, then compare the result with the checksum file.
