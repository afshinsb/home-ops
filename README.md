<div align="center">
  <img src="docs/banner.svg" width="100%" alt="HOME OPS — A quiet home screen for a busy homelab.">
  <p><strong>A self-hosted dashboard for your apps, servers and backups.</strong><br>
  Launch a service, check a host or see when your last backup passed verification.</p>
  <p>
    <a href="https://github.com/afshinsb/home-ops/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/afshinsb/home-ops?style=flat-square&amp;color=346681"></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-48705b?style=flat-square"></a>
    <a href="https://github.com/afshinsb/home-ops/actions/workflows/release.yml"><img alt="Build and tests" src="https://github.com/afshinsb/home-ops/actions/workflows/release.yml/badge.svg?branch=main"></a>
  </p>
  <p><strong><a href="#try-it">Try the demo</a> &nbsp; · &nbsp; <a href="#install-home-ops">Install</a> &nbsp; · &nbsp; <a href="#take-a-tour">Screenshots</a> &nbsp; · &nbsp; <a href="docs/integrations.md">Integrations</a> &nbsp; · &nbsp; <a href="docs/guide.md">Guide</a></strong></p>
</div>

![HOME OPS in dark mode with four groups of apps, network status, host meters and backup checks](docs/overview.png)

<p align="center"><sub>Works offline &nbsp; · &nbsp; Python 3.11+ &nbsp; · &nbsp; Optional encrypted credential storage &nbsp; · &nbsp; Docker on AMD64 and ARM64</sub></p>

## Try it

The demo uses fictional apps and readings. You can explore it without an account, API keys or running services.

```sh
git clone https://github.com/afshinsb/home-ops.git
cd home-ops
python3 server.py --demo
```

On Windows, use `py -3 server.py --demo` for the last command. Prefer Docker? Run `docker compose up --build` from the project folder. You can also [download and extract the release ZIP](https://github.com/afshinsb/home-ops/releases/latest).

Open **[127.0.0.1:8080](http://127.0.0.1:8080/)** and look for the **Demo** badge. Press <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> and search for **Cinema**. Select **Cedar** to inspect a host or **Backups** to see the evidence behind a report.

## Take a tour

### Start with the setup you have

<table><tr>
<td width="50%" valign="top"><img src="docs/first-run.png" width="100%" alt="Choose shortcuts, services or machines in the first-run wizard"></td>
<td width="50%" valign="top">

**Shortcuts** work without Docker services or monitoring. Create your own categories in **Edit apps**.

**Services** can show metrics, discover Docker apps and import the shortcuts you select.

**Hosts** connects up to 64 agents. [Set up an agent](docs/agents.md) on Linux, Windows or macOS.

All three are available from the same workspace. These choices are available in an installed dashboard. The demo uses fictional data.

</td></tr></table>

### Arrange the overview

In **Settings → Overview & Status**, move panels up or down and choose automatic, half or full width. Turn off panels you do not need. Panels without a data source stay hidden. The layout adapts to your phone.

<details>
<summary>See the layout editor and Docker import</summary>

<img width="35%" src="docs/panel-layout.png" alt="Overview layout settings on a phone">
<img width="58%" src="docs/discovery.png" alt="Choosing two Docker shortcuts to import">

</details>

### From the server rack to your phone

Open the four squares beside the logo and choose **Infrastructure** to compare hosts. **Running** means a process is present. **Healthy** means a check passed. HOME OPS clears stale readings when a feed stops updating.

<table>
<tr>
<td width="75%" valign="top"><strong>Infrastructure · Light</strong><br><br><img width="100%" src="docs/hosts.png" alt="CPU, memory, storage and traffic for three example hosts"></td>
<td width="25%" valign="top"><strong>Dock · Paper</strong><br><br><img width="100%" src="docs/mobile.png" alt="A compact mobile launcher with 21 app shortcuts"></td>
</tr>
</table>

### Make it yours

Search Settings for a theme, icon shape or layout. Try a compact dock on your phone or wide shelves with category labels on a desktop.

<table>
<tr>
<td width="74%" valign="top"><strong>Desktop settings</strong><br><br><img width="100%" src="docs/appearance.png" alt="Appearance settings with Dark, Light and Paper themes and accent colors"></td>
<td width="26%" valign="top"><strong>Mobile settings</strong><br><br><img width="100%" src="docs/settings-mobile.png" alt="Searchable settings grouped by category on mobile"></td>
</tr>
</table>

## Decide what guests see

In **Settings → Guest Permissions**, filter by category, select several apps and set their access together. Choose **Preview** to see exactly what you’re sharing before saving. Guests can open approved links and see any status indicators you share. Your editor and reports stay private.

<table>
<tr>
<td width="57%" valign="top"><strong>Guest permissions</strong><br><br><img width="100%" src="docs/administration.png" alt="Cinema, Radio and Photos shared as links with other apps private"></td>
<td width="43%" valign="top"><strong>Guest launcher</strong><br><br><img width="100%" src="docs/guests.png" alt="Guest view with only the three approved apps"></td>
</tr>
</table>

<details>
<summary><strong>See the admin sign-in screen</strong></summary>

![HOME OPS sign-in with password recovery and a link back to shared apps](docs/welcome.png)

Manage active browsers in **Settings → Sessions**. [Administration and recovery](docs/guide.md#administration)
</details>

## Build a dashboard

<table>
<tr>
<td width="61%" valign="top">

**Movie night**

In an installed workspace, choose **All apps → Workspace**. Give your dashboard a name, pick your shortcuts and add a note or metric. Each browser tab remembers its dashboard.

**Services**

Choose **Services → Add service** to [connect a service](docs/integrations.md) or map numeric fields from a JSON API. Review shortcuts from [automatic discovery](docs/guide.md#automatic-discovery) before adding them. You can skip the wizard after pairing and reopen it under **Settings → Launcher**.

- **Infrastructure** · Docker, Proxmox, Portainer, Traefik, Prometheus, Alertmanager
- **Media** · Jellyfin, Plex, Emby, Immich, Seerr
- **DNS** · Pi-hole, AdGuard Home
- **Downloads** · Sonarr, Radarr, Lidarr, Readarr, Prowlarr, qBittorrent
- **Automation** · Home Assistant

**Backup**

Export your shared configuration, restore it or undo the last restore. [What the export includes](docs/guide.md#configuration-backup)

</td>
<td width="39%" valign="top"><img width="100%" src="docs/workspace.png" alt="Building a Movie night dashboard with three shortcuts and a note"></td>
</tr>
</table>

<details>
<summary><strong>See the integration manager</strong></summary>

<img src="docs/service-manager.png" width="460" alt="Workspace service editor for Home Assistant with an optional shortcut and private API key">

</details>

## Install HOME OPS

### Install with Docker Compose

Download [compose.install.yaml](https://github.com/afshinsb/home-ops/releases/download/v1.6.3/compose.install.yaml) into an empty folder. From that folder, run these two commands. Docker pulls the public v1.6.3 image for AMD64 or ARM64.

```sh
docker compose -f compose.install.yaml up -d --wait
docker compose -f compose.install.yaml exec dashboard python server.py --pair
```

On the Docker host, open [HOME OPS](http://127.0.0.1:8080/), enter the one-time code and choose an admin password. The wizard lets you start with apps, services or hosts. For a remote server, keep the loopback binding and use an SSH tunnel such as `ssh -L 8080:127.0.0.1:8080 user@server` from your computer.

**Upgrading an existing installation?** [Back up the full profile volume](docs/guide.md#persistent-installation) first. Keep your existing settings and the `home-ops-profile` volume. Check any `HOME_OPS_IMAGE` override in `.env`, then run only the first command and sign in with your existing password.

Prefer Python? Install `cryptography` using `python3 -m pip install cryptography` in your virtual environment before using or upgrading saved integration credentials. The dashboard runs without this package when using keyless or environment-managed integrations. In the extracted source folder run `python3 server.py --setup` or `py -3 server.py --setup` on Windows. Run `python3 server.py --pair` in a second terminal (Windows uses `py -3 server.py --pair`). No catalog file is required.

For guided installation, backups and rollback, download [manage.py](https://github.com/afshinsb/home-ops/releases/download/v1.6.3/manage.py) alongside the Compose file. Run `python3 manage.py install` for a new installation or [follow the upgrade guide](docs/guide.md#guided-docker-maintenance) for an existing volume.

### Try v1.6.3 alongside an existing installation

Use the source ZIP or an offline image from this build. The [preview Compose file](compose.preview.yaml) uses port **8160** and a separate volume named `home-ops-preview-profile`. It will not pick up an existing standard profile.

From the extracted source folder, run the following commands. If you downloaded a prebuilt image, replace the first command with `docker load -i home-ops-1.6.3-linux-amd64.tar.gz`. Use the `arm64` archive on Apple Silicon and 64-bit Raspberry Pi systems.

```sh
docker build -t home-ops:1.6.3 .
docker compose -f compose.preview.yaml up -d --wait
docker compose -f compose.preview.yaml exec dashboard python server.py --pair
```

Open [the preview](http://127.0.0.1:8160/), enter the one-time code and choose a password. Stop the preview with `docker compose -f compose.preview.yaml down`. This keeps the preview volume.

[Automatic HTTP checks](docs/guide.md#automatic-health-checks) · [Upgrades and backups](docs/guide.md#persistent-installation) · [Check for updates](docs/guide.md#about-and-updates)

The file-based collector requires Linux. The reporting agent also supports Windows and macOS with psutil. [Docker setup and private data](docs/guide.md#docker-compose) · [Changelog](CHANGELOG.md)

## Arrange your apps

Choose **All apps → Edit apps**, hold a shortcut for half a second, or right-click it and choose **Edit apps**. Icons begin to wiggle and their links stay closed while you arrange them.

- **Drag an app** to reorder it or move it into another category. Drag the category name to move the whole row.
- **Tap an icon** to change its name, link, description, symbol, category or position. Use **+ App** and **+ Category** to add your own.
- **Done** saves and locks. **Cancel** discards the edits. To restore the original catalog, unlock, select the reset arrow twice, then choose **Done**.

The installer shares one layout. Demo and classic catalog mode default to browser storage. For [one shared profile](docs/guide.md#shared-profile), add `--profile-dir local/profiles` to the server command. The demo and local workspace have separate layouts. [Learn how the editor handles links and health checks](docs/guide.md#launcher-editor).

## Connect your machine

For agent reporting, start with [Workspace → Hosts](docs/agents.md). For an optional file-based catalog with host telemetry, stop the demo with **Ctrl C**. Copy the starter file once, then edit the example link in `local/catalog.json`.

```sh
mkdir -p local
cp -n examples/starter.json local/catalog.json
python3 server.py
```

On Windows, create the `local` folder, copy `examples/starter.json` into it as `catalog.json` and start `py -3 server.py`.

You now have a working launcher. On **Linux**, open a second terminal in the same folder to add live readings.

```sh
python3 collect.py
```

Within a few seconds, the **Local** host shows CPU, memory, root filesystem usage, uptime, and network traffic. The collector runs as an ordinary user. It reads no command lines, environment variables, or container sockets.

### Bring your own checks

Already have a backup script or a service monitor? Have one trusted producer write a small JSON snapshot. The dashboard reads it every two seconds while visible. You decide which checks matter.

| What you want to see | Where to start |
| --- | --- |
| Apps, links, groups and host names | [Edit your catalog](docs/guide.md#catalog) |
| Service health, backup verification and custom reports | [Write a snapshot](docs/guide.md#telemetry) |
| Traffic history and top memory consumers | [Field reference](docs/guide.md#field-reference) |
| Daily photos and forecasts | [Optional providers](docs/guide.md#optional-providers) |

## Where your data goes

The native server and Compose host port default to loopback. Private installations require admin sign-in. The standalone demo stays open. Keep the dashboard on a trusted machine. New installations fetch a wallpaper from Lorem Picsum after sign-in. To start with local artwork instead, set `HOME_OPS_WALLPAPER=studio` before the first sign-in. Opening a configured link takes you to that service.

Keep your own files in the ignored `local/` directory. Treat every field you supply as visible to the browser. Keep credentials and raw logs out of the dashboard. The [privacy notes](docs/guide.md#privacy) cover browser storage and sharing.

## Under the hood

`server.py` serves the interface and reads JSON. The [client](src/) uses plain JavaScript, CSS and inline SVG. [collect.py](collect.py) is an optional example of a data producer. There is no build step.

```sh
python3 -m unittest discover -s tests -v
```

## Contribute

[Contribute a connector](CONTRIBUTING.md) · [Report a bug](https://github.com/afshinsb/home-ops/issues/new/choose) · [Release history](CHANGELOG.md)

## License

[MIT](LICENSE) · Designed and built by [Afshin Saberi (@afshinsb)](https://github.com/afshinsb) · © 2026
