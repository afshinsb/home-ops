# Configure HOME OPS

[Back to the overview](../README.md) · [Starter catalog](../examples/starter.json) · [Complete example snapshot](../examples/telemetry.json)

## Administration

HOME OPS has one administrator per installation. On first launch or an upgrade from v1.3, the private dashboard stays locked until you create that account. Keep terminal access to the server. The standalone fictional demo has no admin controls.

### Create the administrator

Start the dashboard. In a second interactive terminal, run the matching command from your installation directory.

| Installation | One-time setup |
|---|---|
| Prebuilt Docker installer | `docker compose -f compose.install.yaml exec dashboard python server.py --pair` |
| Local catalog Compose files | `docker compose -f compose.yaml -f compose.local.yaml exec dashboard python server.py --pair` |
| Python | `python3 server.py --pair` |
| Windows Python | `py -3 server.py --pair` |

Enter the code directly in [HOME OPS](http://127.0.0.1:8080/) and choose a unique password of 15 to 256 characters. The code expires in ten minutes. Generating a new code replaces the old one. Keep the code private. The server stores a salted scrypt password hash. On a new installation, continue to the launcher wizard.

### Guest permissions

Open **Settings → Guest Permissions**. Search by app or filter by category. Set access individually or select matching apps and use **Set access**. Choose **Preview** to review the guest page before saving. Confirm your password to expand access.

| Permission | Visible without signing in |
|---|---|
| Private | Nothing for this app |
| Link only | App name and exact destination |
| Link + status | Name, destination and a basic availability indicator |

Shared links appear on a separate guest page. Guests have no edit controls or access to the private catalog, profile, reports or raw telemetry. Choose **Admin sign in** to return to your dashboard. Clear the filters, select all apps, choose **Private**, then **Save** to stop sharing. Open guest pages check for changes every ten seconds.

Share only destinations safe for anyone who can reach this instance. Changing a name or URL prevents the existing permission from matching. Links containing credentials, queries or fragments are excluded. A path can also contain secrets, so review the entire address. Revoking a link cannot erase a previously seen URL. Secure each destination independently. In browser-only mode the server knows the original catalog links. Use the shared installer to control guest access to saved shortcuts.

### Sessions and recovery

**Account & Security** lets you sign out or change your password. A password change ends other sessions. **Sessions** shows browser and device estimates, activity and expiry. Sign out one other session or all of them. Up to eight sessions can be active. Server restarts end all sessions. Idle sessions expire after 30 minutes and all sessions expire after 12 hours. App edits require recent password confirmation. After 15 minutes you may be prompted again before entering the editor or saving. Five unsuccessful attempts in a minute temporarily pause password checks across this single account.

If you lose the password, run the pairing command above with `--recover` in place of `--pair`. Select **Forgot password?** on the sign-in page. Completing recovery signs everyone out and clears guest permissions. Your apps and preferences remain intact.

The Docker installer keeps access data in `/data/access` inside the persistent volume. Python uses `local/access`. If you override `--access-dir`, use the same private directory for setup, recovery and the server. Use one server per access directory. Protect backups and exclude this directory from source control. Restoring old account data also restores its password hash and permissions. Older versions lack the access controls, so keep a rollback isolated.

## Persistent installation

Use the prebuilt image and Compose file from the [installation guide](../README.md#install-home-ops). For an offline archive, verify its SHA-256 checksum before loading. The wizard appears on a new, empty workspace. Choose shortcuts, services or [host monitoring](agents.md), then select a theme and launcher style. You can use all three paths later. Use **All apps → Edit apps** to make changes.

If port 8080 is busy, add `HOME_OPS_PORT=8081` to a local `.env` beside the Compose file and open `http://127.0.0.1:8081/`.

The installer uses a named volume, `home-ops-profile`, mounted at `/data`. Keep the Compose file and local environment settings. To back up the dashboard, stop it with `docker compose -f compose.install.yaml stop`, export the volume using Docker Desktop or your volume backup tool, then run `docker compose -f compose.install.yaml start`. Preserve the volume when replacing containers. Protect the entire volume, including the integration encryption key and older backups. Before migrating from v1.6.0, keep a matching copy of the prior volume. Older releases cannot open the encrypted connection format. Upgrade by obtaining the next matching Compose file and running it with `up -d`. For an offline upgrade, load the matching image first and set `HOME_OPS_IMAGE` to its local tag when using v1.5.2 or later. Keep the prior image and Compose file for rollback. Run only one server per profile.

Python setup stores the profile under `local/profiles`. Copy the directory with the server stopped. When upgrading a classic installation, preserve the catalog, profiles and command flags. To move browser-only settings to a server profile first, follow [Shared profile](#shared-profile) in classic mode before enabling `--setup`. Use the same profile directory and photo mode.

## Configuration backup

Open **All apps → Workspace → Backup** in the shared installer. **Export JSON** downloads the current server profile with a format identifier, saved appearance, launcher order and shortcuts, dashboards, widgets and saved weather locations. Keep this file private. It can include internal URLs, notes and locations. A browser-only layout must be moved to a shared profile before export.

To restore, select a trusted HOME OPS JSON export and choose **Import & restore**. Confirm replacement of the shared profile. The server checks the format and validates every section before writing. **Undo last restore** swaps the current profile with the previous one. This is one recovery point. Keep downloaded copies for older versions.

The export excludes account data, guest permissions, integration configuration, agent registrations, telemetry, wallpaper binaries and the base catalog. Keep separate backups of the volume and server files for full disaster recovery. Restore the matching catalog and source IDs before importing a configuration on another installation. Existing permissions remain bound to their approved URLs on that installation.

See [Services and dashboards](integrations.md) for connector setup and custom widgets.

## Automatic health checks

Approve up to 32 exact HTTP or HTTPS links in `HOME_OPS_HEALTH_URLS`. Use addresses reachable from the dashboard server. In Docker, localhost means the container. Omit credentials, query parameters and fragments. The list is visible to the administrator. Only approve endpoints safe to read repeatedly.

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

The lock prevents accidental moves. The signed-in administrator can unlock the layout. On Overview or Applications, choose **All apps → Edit apps**. You can also hold a shortcut for half a second or right-click it and choose **Edit apps**. While unlocked, tap a category name to rename it or choose a new symbol. Use Position to reorder an item without dragging. Removing a category transfers its apps to the first remaining category. At least one category stays available.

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

## Automatic discovery

Open **Workspace → Services** or **Discover my services** in the wizard. Check addresses before adding shortcuts. A guessed port or scheme can be wrong. Discovery never grants guest access or tests links. Configured health URLs, supported Docker connections and running Proxmox guests can also supply suggestions.

For host discovery, run the following on the machine with the services. Replace the origin with its browser-accessible address, without a port. Omit either discovery flag to limit sources.

```sh
python3 collect.py --discover docker --discover system --web-origin http://server.example.org --inventory local/discovery.json
```

Schedule this every two minutes with a host timer. The server ignores files older than five minutes. Native installs read local/discovery.json. For Compose, use a dedicated output directory containing only discovery.json, readable by container UID 10001. Bind that directory read-only at /app/local. Keep Docker access on the host. Never mount the Docker socket in the dashboard. For remote machines use the same discovery flags and origin with the reporting agent instead of --inventory.

Docker suggestions use published web ports or explicit homeops.url and homeops.name labels. The homepage.href and homepage.name labels also work. Set homeops.hide=true to exclude a container. Use only non-sensitive URLs without credentials, query strings or fragments. System discovery matches known running services on Linux with systemd or Windows with psutil. No network scan is performed. The host inventory is limited to 96 entries, a reporting agent to 32.

## Optional providers

New installations use **Online photos** with fixed rotation. After sign-in, the server requests a photo from Lorem Picsum. Shuffle fetches a different photo. Daily changes it with the UTC day. A failed first download displays temporary artwork and retries later. Existing choices are preserved on upgrade.

Select **Settings → Wallpaper** and open the source menu on the preview to choose **Online photos**, **Studio artwork** (three offline designs), or **Add photos** for up to 12 personal images. To start offline set `HOME_OPS_WALLPAPER=studio` in the Compose .env file or the native server environment before first launch. The browser converts uploads to JPEG. Uploaded images are outside the JSON export. Keep a separate copy. **Settings → Launcher → Weather** manages the header and cities. No location is guessed.

For classic browser-only mode use these flags individually or together.

```sh
python3 server.py --weather --photos
```

- **Weather** enables city search and forecasts for up to five locations. Open-Meteo receives search terms and coordinates through the server.
- **Photos** fetches random wallpapers through Lorem Picsum and its image CDN. Remote providers see the server's outbound IP. In shared setup, choose Studio to switch back without changing profile directories.

## About and updates

Open **Settings → About**. About shows the version, creator credit and a link to GitHub releases. Use the refresh button to compare the installed version with GitHub. This bypasses the automatic cache. Manual checks within 15 seconds share a result. Start the server with `--updates` to also compare versions when About opens. The server requests the latest stable tag from GitHub, caches a successful response for two minutes and never installs updates. Without this flag, the link is available without an automatic request.

## Shared profile

For an installation used by one person across browsers, run `python3 server.py --profile-dir local/profiles` with your local catalog. Add `--demo` to test with sample data. Start in the browser that already has your preferred layout. The first saved copy of each section initializes the profile. A browser with no saved choices leaves that section alone.

The profile shares theme, spacing, icon choices, launcher groups and order, shortcuts, saved weather locations and wallpaper. Other visible tabs check every ten seconds and on return. Finish editing or close the settings dialog to receive updates. If another browser saved the same section first, reload before editing again. The lock prevents accidental edits. Only signed-in administrators can read and change the shared profile. The server still listens on loopback by default. A second device can use an SSH local forward to the same loopback port.

The server stores `profile.json` and `wallpaper.bin` in separate subdirectories for demo and local workspaces and for studio and online backgrounds. Keep the directory outside version control. Docker users should bind a separate writable profile directory owned by the container user and pass its container path to `--profile-dir`. Keep the catalog mount read-only.

Daily rotates once per UTC day in shared mode. Fixed keeps the current image until Shuffle. Adjusting Window transparency overrides reduced transparency for panels and popovers. Reset follows the system preference again. Unlocked icons wiggle even with reduced motion, and locking stops the animation.

## Privacy

Keep this server on loopback. Use a trusted machine and browser profile. The local HTTP listener has no TLS. Cookies are scoped by host and can reach services on other ports on that host. Avoid running untrusted local services. Do not publish the dashboard directly to the internet.

The dashboard reads trusted input files. Nested data can reach the browser even if a field is hidden in the interface. Exclude credentials, signed links, tokens, command lines, private addresses and raw logs. Keep private files in `local/`. Git ignores that folder by default, which does not protect files you force-add or previously committed.

Preferences, saved cities and wallpaper data can persist in browser storage. Clear site data to reset them. For screenshots, use a fresh browser profile and launch with `--demo` alone. Review images before sharing.

## Docker Compose

From the extracted release folder, run `docker compose up --build -d`. Open [the demo](http://127.0.0.1:8080/) on the same machine. Stop it with `docker compose down`. The image builds from source with Python 3.13. No registry account is required.

### Use your own data on Linux

Run these commands as your normal user. Edit the copied catalog to replace the example app.

```sh
mkdir -p local/access
cp -n examples/starter.json local/catalog.json
export LOCAL_UID=$(id -u) LOCAL_GID=$(id -g)
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

The second file turns off demo mode, uses your numeric user and group IDs, and mounts the catalog folder read-only and gives the administrator store its own writable mount. Follow the [pairing steps](#administration) after starting the container. Restart the dashboard after editing the catalog. Run `python3 collect.py` on the **Linux host** in a separate terminal for host readings. No Docker socket or privileged container is needed.

For a custom feed on Docker Desktop, set `LOCAL_UID` and `LOCAL_GID` to numeric IDs with read access to the mounted files, or use the native Python launcher. The bundled collector cannot read macOS or Windows host metrics.

Inside Docker the server listens on all container interfaces. Compose publishes only on `127.0.0.1:8080`. Keep the container on a trusted network and leave the port mapping intact. Avoid `--container` when running directly from Python.

### Verify the download

Download the ZIP and matching `.sha256` file from the release. In the download directory run `sha256sum -c home-ops-1.6.3.zip.sha256` on Linux, substituting your version. On macOS use `shasum -a 256` and on Windows use `Get-FileHash` on the ZIP, then compare the result with the checksum file.

## Guided Docker maintenance

Use the matching release's `manage.py` and `compose.install.yaml` in the same directory with Python 3.11+ and Docker Compose v2. Keep the same project name, port and environment. This helper supports the stock single-volume installation. For custom mounts or overrides, use your own deployment and backup process.

| Command | Result |
| --- | --- |
| `python3 manage.py install` | Start a fresh dashboard. Follow the setup code instructions on the sign-in page. |
| `python3 manage.py backup` | Stop briefly, clone the data volume and resume the same installation. |
| `python3 manage.py upgrade` | Pull the version in Compose, confirm downtime and start it on a clone. The old volume and image are retained. |
| `python3 manage.py rollback` | Boot a copy of the previous restore point. Keep the current volume as the next restore point. |
| `python3 manage.py start` | Start the active installation after a stop. |

**After an upgrade or rollback, use the helper for starts.** It selects the active profile with `compose.active.json`. When using Compose directly, pass both `-f compose.install.yaml -f compose.active.json` if the latter exists, including when pairing or recovering. Keep `compose.previous.json` for rollback. Both files point to local Docker volumes and tagged images. Only the latest restore point is selected automatically. Each operation needs free space for a full profile copy. Remove obsolete copies only after verifying independent backups. Avoid pruning required Docker objects.

The helper waits for container health and attempts to restart the previous installation if activation fails. Verify sign-in, apps and services before accepting an upgrade. Sessions end at restart. Local volume copies do not cover disk loss, server-managed environment variables or separately mounted keys.
