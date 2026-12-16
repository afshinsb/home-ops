# Changelog

## v1.6.3

- New installations start with a real photo from Lorem Picsum after sign-in. Set `HOME_OPS_WALLPAPER=studio` before launch for local artwork. Existing selections are preserved.
- Choose Online photos, Studio artwork or a personal collection in Settings → Wallpaper. A temporary provider outage no longer leaves a new dashboard without a background.
- Move Weather and Manage cities into Settings → Launcher. Keep the sidebar in place when switching to Overview & Status.

## v1.6.2

- Discover shortcut suggestions from opt-in Docker and host inventories, connected services and configured health URLs. Review addresses and import multiple apps together.
- Skip the setup wizard after pairing or reopen it from Settings → Launcher. Access discovery and backup import directly from setup.
- Shuffle local artwork, online photos or a personal collection. Choose a wallpaper source in Settings → Wallpaper.
- Find weather under Settings → Dashboard → Weather. Search for a city to start forecasts.

## v1.6.1

- Set up the launcher from a URL or an available service. Preview themes and window transparency before saving.
- Use the redesigned Workspace to reorder board shortcuts and widgets by dragging or using the arrow keys.
- Test a service before saving. Eleven additional readers bring the total to 20 plus custom JSON. Connector compatibility is tested with fixtures.
- Saved credentials migrate to authenticated encryption. **Back up the volume first.** Native Python users with stored credentials must install `cryptography` before upgrading. [Storage guide](docs/integrations.md)
- Use `manage.py` with stock Docker Compose for guided installation, volume snapshots, upgrades and rollback. [Maintenance guide](docs/guide.md#guided-docker-maintenance)
- Reduce Docker health check overhead and back off when a host agent loses connectivity.

## v1.6.0

- Start with shortcuts, service integrations or monitored machines. The overview and navigation adapt to available data.
- Use **Workspace → Hosts** to register, rename or remove up to 64 agents and replace individual keys. [Agent guide](docs/agents.md)
- Report resource usage from Linux with Python alone, or from Windows and macOS with psutil. Overdue readings clear after 45 seconds.
- Reorder, hide and resize overview panels from **Settings → Overview & Status**.
- Review and import multiple Docker shortcuts from labels or opt-in published web port suggestions.
- Use `compose.preview.yaml` for a separate preview on port 8160. Back up the full volume before upgrading an installation.

## v1.5.2

- App icons use smaller status dots without outlines.
- Open **All apps → Workspace → Services** to add, edit or remove nine service types and custom JSON metrics. Changes apply without a restart. File and environment sources remain read-only.
- UI credentials are stored unencrypted in the private profile directory. Protect the volume and its backups. Dashboard exports omit connections and keys.
- Compose can pull a versioned multi-platform image from GitHub Container Registry. For an offline archive set `HOME_OPS_IMAGE=home-ops:1.5.2` after loading it.

## v1.5.1

- Search Settings in a desktop sidebar or a grouped mobile list. About shows the installed version and the latest release after a check.
- Sign in on a new welcome screen with setup and recovery instructions for your installation.
- Filter guest permissions by category, edit multiple apps together and preview what guests will see. Stale permission changes are rejected.
- Identify the current browser, review activity and sign out individual sessions from Settings.

## v1.5.0

**Dashboards, service integrations and configuration backups in one release.**

- Open **All apps → Workspace** in the shared installer. Build up to 16 dashboards with shortcuts, notes and metric widgets.
- Optional readers for Docker, Proxmox, Jellyfin, Plex, Pi-hole, AdGuard Home, Sonarr, Radarr and qBittorrent. The adapters have simulated response tests. Check compatibility with your own service versions.
- Review Docker label suggestions before adding apps. Recognized shortcuts get local icons.
- Export and import shared configuration, restore it across browsers and undo the last restore. Keep separate volume backups for account data and wallpaper files.
- Map numeric JSON fields or contribute an adapter. No new runtime dependencies.

[Install or upgrade](https://github.com/afshinsb/home-ops/blob/v1.5.0/README.md#install-home-ops) · [Configure sources](https://github.com/afshinsb/home-ops/blob/v1.5.0/docs/integrations.md) · [Contribute](https://github.com/afshinsb/home-ops/blob/v1.5.0/CONTRIBUTING.md)

Back up the profile volume first. Upgrading from v1.4.1 retains your admin account and shared profile. Earlier installations require [first-time pairing](https://github.com/afshinsb/home-ops/blob/v1.5.0/docs/guide.md#administration).

## v1.4.1

**One admin account and a private dashboard by default.**

- Create the first account using a one-time code from the server terminal. Existing installations keep their profiles and start locked.
- Open the shield in Settings to share individual apps, change your password, end other sessions or sign out.
- Choose **Private**, **Link only** or **Link + status** for each shortcut. Guests get a separate read-only launcher.
- App editing asks for your password again after 15 minutes. Sessions expire after 30 minutes of inactivity or 12 hours total.
- Automatic GitHub checks now cache results for two minutes. **Check now** still bypasses the automatic cache.

**Before upgrading**, back up your profile and make sure you have terminal access. Load the matching Docker image and Compose file, then follow the [admin setup and recovery guide](https://github.com/afshinsb/home-ops/blob/v1.4.1/docs/guide.md#administration). Keep the server on loopback. The standalone fictional demo remains open.

The v1.4.0 tag remained unpublished after a macOS test timed out during startup. The permission test now waits for the server to bind its socket before connecting.

## v1.3.0

**Set up your first dashboard in the browser.**

- Download the prebuilt Linux image for amd64 or arm64 and **compose.install.yaml**. Follow the [installation steps](https://github.com/afshinsb/home-ops/blob/v1.3.0/README.md#install-home-ops). Python users can run `python3 server.py --setup`.
- Pick a theme and launcher layout, then add your first shortcut. The server keeps your settings, wallpaper and app order across browsers and restarts.
- Configure `HOME_OPS_HEALTH_URLS` to automatically check approved app links while the dashboard is open.
- Open **Settings → About → Check now** for a fresh release check and timestamp. Updates are never installed automatically.

Existing demo and catalog commands still work. Back up local files and profiles before upgrading. Keep this shared, unauthenticated dashboard private. [Configuration and upgrades](https://github.com/afshinsb/home-ops/blob/v1.3.0/docs/guide.md#persistent-installation).

## v1.2.1

**A cleaner launcher and smoother drag and drop.**

- Choose **All apps → Edit apps**, hold a shortcut for half a second or right-click it to start editing. The permanent lock button is gone.
- Drag previews keep icons at a consistent size. A single insertion line shows where the item will land. On small screens, the preview shows just the icon.
- Open the small info icon beside **Settings** to see the version, credits and a link to the latest release. Start the server with `--updates` to check GitHub when About opens. HOME OPS never installs updates automatically.
- A small footer links to [Afshin Saberi (@afshinsb)](https://github.com/afshinsb).

Download **home-ops-1.2.1.zip** and its SHA-256 checksum below. Preserve your `local/` folder and any shared profile directory when upgrading. Rebuild the image if using Docker.

## v1.2.0

**Keep your dashboard in sync across browsers.** Shared profiles are optional. Browser-only storage remains the default.

- Share app order, categories, shortcuts, appearance, weather locations and wallpaper. Start with the browser that has your preferred layout.
- Keep the same wallpaper across refreshes. In shared mode, Daily rotates once per UTC day and Fixed keeps the current image until you choose Shuffle.
- Adjust window transparency for panels, settings and popovers without changing macOS preferences. Reset follows the system setting again.
- Unlocked icons wiggle even with reduced motion enabled. Extra spacing keeps labels clear.

### Enable a shared profile

Run `python3 server.py --profile-dir local/profiles` with your local catalog. Add `--demo` to try it with sample data. **Everyone who can access the same instance can view and edit its shared profile.** Keep the instance private. See the [setup guide](https://github.com/afshinsb/home-ops/blob/v1.2.0/docs/guide.md#shared-profile).

Download **home-ops-1.2.0.zip** and its SHA-256 checksum below. When upgrading, preserve your `local/` folder and rebuild the image if using Docker.

## v1.1.0

**Arrange your launcher on desktop or mobile.** Select the lock next to All apps to start editing.

- Drag shortcuts within a category or across rows. Drag a category name to move the entire row.
- Add categories and shortcuts, change icons and links, or enter a position without dragging.
- Choose **Done** to save and lock, or **Cancel** to discard. The reset arrow restores the catalog layout.
- Existing service IDs and health feeds stay connected. Changes are private to your browser profile.

Download **home-ops-1.1.0.zip**, extract it and run `python3 server.py --demo`, `py -3 server.py --demo` on Windows, or `docker compose up --build`. Open **http://127.0.0.1:8080/**. When upgrading, keep your existing local folder and rebuild the image if using Docker.

## v1.0.0

The first standalone release of HOME OPS brings a launcher and read-only infrastructure views together on one home screen.

- Open a fictional demo with Python or Docker Compose. No credentials or third-party services are required.
- Organize applications in shelves, a dock, a grid or a list. Search with **Ctrl K** or **⌘ K**.
- Customize Dark, Light and Paper themes, glass surfaces, wallpaper rotation and icon spacing.
- Connect a Linux machine with the included collector or supply your own JSON feed for app health, backups, reports and processes.
- Keep private configuration outside the image. The default port is available only on the local machine.

### Get started

Download **home-ops-1.0.0.zip**, extract it and open the extracted folder in a terminal. Run `python3 server.py --demo` or `docker compose up --build`. On Windows with Python installed, use `py -3 server.py --demo`. Open **http://127.0.0.1:8080/**.

The Python dashboard targets Linux, macOS and Windows with Python 3.11 or newer. Docker builds locally for Linux AMD64 and ARM64, including 64-bit Raspberry Pi OS. The bundled host collector requires Linux. Additional service checks need your own data feed.
