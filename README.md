<div align="center">
  <img src="docs/mark.svg" width="64" alt="">
  <h1>HOME OPS</h1>
  <p>
    <a href="https://github.com/afshinsb/home-ops/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/afshinsb/home-ops?style=flat-square&amp;color=346681"></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-48705b?style=flat-square"></a>
    <a href="https://github.com/afshinsb/home-ops/actions/workflows/release.yml"><img alt="Build and tests" src="https://github.com/afshinsb/home-ops/actions/workflows/release.yml/badge.svg?branch=main"></a>
  </p>
  <p><strong>A quiet home screen for a busy homelab.</strong></p>
  <p>Launch an app, spot a struggling host, or see when a backup last passed verification.</p>
  <p><sub>Designed and built by <a href="https://github.com/afshinsb">Afshin Saberi (@afshinsb)</a></sub></p>
  <p><a href="#try-it">Try it</a> &nbsp; · &nbsp; <a href="#make-it-yours">Connect your machine</a> &nbsp; · &nbsp; <a href="docs/guide.md">Configuration guide</a></p>
</div>

![Dark desktop overview with a grouped launcher, network summary, host meters, operations and memory usage](docs/overview.png)

<p align="center"><sub>Fictional demo workspace &nbsp; · &nbsp; Python 3.11+ &nbsp; · &nbsp; Standard library only &nbsp; · &nbsp; Works offline</sub></p>

## Install HOME OPS

Download **compose.install.yaml** and a prebuilt image from [v1.5.1](https://github.com/afshinsb/home-ops/releases/tag/v1.5.1). Choose **amd64** for Intel or AMD and **arm64** for Apple Silicon or a 64-bit Raspberry Pi. Docker Desktop should use Linux containers.

```sh
docker load -i home-ops-1.5.1-linux-amd64.tar.gz
docker compose -f compose.install.yaml up -d
docker compose -f compose.install.yaml exec dashboard python server.py --pair
```

Use the arm64 filename on ARM. Open [HOME OPS](http://127.0.0.1:8080/), enter the one-time code from your terminal and create your admin password. Choose your theme and layout, then add your first app. The volume `home-ops-profile` keeps settings, apps and wallpaper across container replacements. Keep the loopback binding.

**Upgrading from v1.3?** Back up the volume first. The first sign-in requires terminal access. Use **Settings → Administration** to manage guest links, passwords and sessions. [Administration and recovery](docs/guide.md#administration)

Prefer Python? From the release ZIP run `python3 server.py --setup` or `py -3 server.py --setup` on Windows. Run `python3 server.py --pair` in a second terminal (Windows uses `py -3 server.py --pair`). No catalog file is required.

[Automatic HTTP checks](docs/guide.md#automatic-health-checks) · [Upgrades and backups](docs/guide.md#persistent-installation) · [Check for updates](docs/guide.md#about-and-updates)

## Build a dashboard

<img src="docs/workspace.png" width="320" align="right" alt="A sample Cinema dashboard showing container counts, a note and a shortcut">

In the installer, choose **All apps → Workspace**. Make a dashboard for movie night, server maintenance or another group of apps. Combine shortcuts, notes and live metrics. Each tab remembers its selected dashboard.

**Services** shows connections and lets you review links discovered from Docker labels. [Connect a service](docs/integrations.md) for Docker, Proxmox, Jellyfin, Plex, Pi-hole, AdGuard Home, Sonarr, Radarr or qBittorrent. Map numeric fields from another JSON API for custom widgets.

**Backup** exports or restores a shared configuration and lets you undo the last restore. [What the export includes](docs/guide.md#configuration-backup) · [Contribute a connector](CONTRIBUTING.md)

<br clear="right">

## Decide what guests see

<table>
<tr>
<td width="55%" valign="top">

**Settings → Administration**

<img src="docs/administration.png" alt="Guest Permissions in Settings with two example apps shared">

</td>
<td valign="top">

**Guest launcher**

<img src="docs/guests.png" alt="Guests see the two shared example apps and an admin sign-in button">

Guests see only the links you approve. You can also share individual status indicators. The private launcher, editor and reports require admin sign-in.

</td>
</tr>
</table>

## Try it

[Download the latest release](https://github.com/afshinsb/home-ops/releases/latest) and extract the ZIP, or clone this repository. Open a terminal in the extracted folder and choose one option.

| Platform | Start the demo |
| --- | --- |
| Linux or macOS with Python 3.11+ | `python3 server.py --demo` |
| Windows with Python 3.11+ | `py -3 server.py --demo` |
| Docker Compose on Linux AMD64 or ARM64 | `docker compose up --build` |
| Docker Desktop on macOS or Windows | Use Linux containers and the same Compose command |

The demo image builds locally. ARM64 includes 64-bit Raspberry Pi OS. Only the optional collector requires Linux. [Docker setup and private data](docs/guide.md#docker-compose) · [Changelog](CHANGELOG.md)


Open **[127.0.0.1:8080](http://127.0.0.1:8080/)** in a modern browser. The **Demo** badge means every reading comes from the bundled example. You can explore without an account, API key, or running services.

**Take the short tour**

1. Press **Ctrl K** or **⌘ K** and type **Cinema**. Demo apps open a detail view. Give an app a URL to launch it directly.
2. Select **Cedar** to inspect the host behind the meters. Open **Backups** to see the evidence behind a report.
3. Open the four squares beside the logo to switch between Overview, Infrastructure, Applications, Network, Storage & Backups, and Activity.
4. Try **Paper** with a compact dock, or **Dark** with wide shelves. Adjust the icon shape, spacing, status dots, and glass transparency. Your browser remembers the choices.

<table>
<tr>
<td width="74%" valign="top">

### Look closer when you need to

![Light theme showing three fictional hosts and their network activity](docs/hosts.png)

**Running** means a process is present. **Healthy** means a check passed. HOME OPS keeps those signals separate and clears old readings when a feed stops updating.

</td>
<td width="26%" valign="top">

### On mobile

<img src="docs/mobile.png" alt="Paper theme launcher on a narrow screen" width="100%">

</td>
</tr>
</table>

## Arrange your apps

Choose **All apps → Edit apps**, hold a shortcut for half a second, or right-click it and choose **Edit apps**. Icons begin to wiggle and their links stay closed while you arrange them.

- **Drag an app** to reorder it or move it into another category. Drag the category name to move the whole row.
- **Tap an icon** to change its name, link, description, symbol, category or position. Use **+ App** and **+ Category** to add your own.
- **Done** saves and locks. **Cancel** discards the edits. To restore the original catalog, unlock, select the reset arrow twice, then choose **Done**.

The installer shares one layout. Demo and classic catalog mode default to browser storage. For [one shared profile](docs/guide.md#shared-profile), add `--profile-dir local/profiles` to the server command. The demo and local workspace have separate layouts. [Learn how the editor handles links and health checks](docs/guide.md#launcher-editor).

## Make it yours

For an optional file-based catalog with host telemetry, stop the demo with **Ctrl C**. Copy the starter file once, then edit the example link in `local/catalog.json`.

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

The native server and Compose host port default to loopback. Private installations require admin sign-in. The standalone demo stays open. Keep the dashboard on a trusted machine. The default setup uses local artwork and makes no requests to third-party providers. Opening a configured link takes you to that service.

Keep your own files in the ignored `local/` directory. Treat every field you supply as visible to the browser. Keep credentials and raw logs out of the dashboard. The [privacy notes](docs/guide.md#privacy) cover browser storage and sharing.

## Under the hood

`server.py` serves the interface and reads JSON. The [client](src/) uses plain JavaScript, CSS and inline SVG. [collect.py](collect.py) is an optional example of a data producer. There is no build step.

```sh
python3 -m unittest discover -s tests -v
```

## License

[MIT](LICENSE) · Copyright © 2026 [afshinsb](https://github.com/afshinsb)
