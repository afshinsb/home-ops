<div align="center">
  <img src="docs/mark.svg" width="64" alt="">
  <h1>HOME OPS</h1>
  <p><strong>A quiet home screen for a busy homelab.</strong></p>
  <p>Launch an app, spot a struggling host, or see when a backup last passed verification.</p>
  <p><sub>Designed and built by <a href="https://github.com/afshinsb">@afshinsb</a></sub></p>
  <p><a href="#try-it">Try it</a> &nbsp; · &nbsp; <a href="#make-it-yours">Connect your machine</a> &nbsp; · &nbsp; <a href="docs/guide.md">Configuration guide</a></p>
</div>

![Dark desktop overview with a grouped launcher, network summary, host meters, operations and memory usage](docs/overview.png)

<p align="center"><sub>Fictional demo workspace &nbsp; · &nbsp; Python 3.11+ &nbsp; · &nbsp; Standard library only &nbsp; · &nbsp; Works offline</sub></p>

## Try it

From the repository folder, run one command.

```sh
python3 server.py --demo
```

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

## Make it yours

Stop the demo with **Ctrl C**. Copy the starter file once, then edit the example link in `local/catalog.json`.

```sh
mkdir -p local
cp -n examples/starter.json local/catalog.json
python3 server.py
```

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

The server listens on loopback. It has **no login screen**. Keep it on a trusted machine. The default setup uses local artwork and makes no requests to third-party providers. Opening a configured link takes you to that service.

Keep your own files in the ignored `local/` directory. Treat every field you supply as visible to the browser. Keep credentials and raw logs out of the dashboard. The [privacy notes](docs/guide.md#privacy) cover browser storage and sharing.

## Under the hood

`server.py` serves the interface and reads JSON. The [client](src/) uses plain JavaScript, CSS and inline SVG. [collect.py](collect.py) is an optional example of a data producer. There is no build step.

```sh
python3 -m unittest discover -s tests -v
```
