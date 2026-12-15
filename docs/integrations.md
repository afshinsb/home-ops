# Services and dashboards

The installer and Python `--setup` enable **All apps → Workspace**. A classic catalog can use the workspace with `--profile-dir`. Integrations are optional. If you configure none, no integration workers run.

## Add your first service

In v1.5.2 or later, open **All apps → Workspace → Services → Add service** as the administrator.

1. Choose a connector and name it. Enter a base URL the dashboard server can reach. For custom JSON, enter the full endpoint and add up to six label and field path pairs.
2. Optionally enter a browser shortcut and a restricted credential. Use HTTPS with credentials. Only local loopback accepts credentials over HTTP.
3. Select **Test connection** to verify the response before saving. Testing contacts the endpoint once and returns only a status. Choose **Save service**, then **Refresh list** after a few seconds. Review a discovered link before adding it to the launcher.
4. Select **Edit** to rename or remove a service. Leave an existing key blank to keep it. Changing the endpoint or connector requires replacing or removing the key. Removing a connection leaves shortcuts and widgets in place.

**Protect your profile volume.** v1.6.1 encrypts the entire connections file with AES-256-GCM when any saved key is present. A random 32-byte key is generated in `connections.key` beside the file by default. This protects a copied connections file, while anyone with the entire volume could decrypt it. To separate the key, set `HOME_OPS_KEY_FILE` to the path of a protected binary file containing 32 random bytes **before** first use or migration. Mount that file read-only for Docker. Back it up separately. Changing keys without migrating the data prevents startup.

Docker includes the encryption library. Native installations that store credentials must install `cryptography` before upgrading. Existing plaintext connections migrate at startup after validation. Protect older backups and use the matching pre-upgrade data when rolling back. Only use the manager on a trusted local installation. Browser responses and dashboard exports exclude saved keys. Back up this directory separately and protect its contents like passwords. If you prefer environment credentials, use the server-managed method below. Those sources are read-only in Workspace.

## Server-managed sources

Use [the example list](../examples/integrations.sample.json) as a reference. Start with a single source you manage. For Python, save the list in `local/integrations.json` next to the optional catalog. For Docker, the installer accepts the JSON array through the `HOME_OPS_INTEGRATIONS` environment variable. You can also mount a file with a separate Compose override such as `compose.services.yaml`:

```yaml
services:
  dashboard:
    volumes:
      - ./local/integrations.json:/app/local/integrations.json:ro
    environment:
      - HOME_OPS_KEY_MOVIES
```

Pre-create the readable file. For example, a Jellyfin installation might use the following list.

```json
[
  {"id":"movies","type":"jellyfin","name":"Movies","url":"https://media.example.org","link":"https://media.example.org/"}
]
```

Supply the matching environment variable to the server through your private runtime or secret manager. Do not put its value in Compose, the source list, the browser or your repository. Users with access to the Docker daemon or the server process may see environment variables. Use dedicated restricted credentials where the provider supports them.

Start with `docker compose -f compose.install.yaml -f compose.services.yaml up -d` or restart your Python dashboard after changing sources. A mounted file takes precedence over the environment list. Open **All apps → Workspace → Services**. Select reviewed destinations, choose a category and click **Add selected**. Source tiles appear in the main overview. Choose **Refresh list** to reread the latest dashboard results. A service may take a minute to appear.

Each ID starts with a lowercase letter and uses up to 32 lowercase letters, digits or underscores. Keep IDs stable. The optional credential variable is `HOME_OPS_KEY_` followed by the uppercase ID. The API base URL can include a path prefix. A link is a separate, optional browser destination. A matching saved shortcut can show the integration status. Existing HTTP checks and telemetry take precedence.

## Supported sources

| Type | Returned information | Server-side credential when needed |
|---|---|---|
| emby | Sessions and active playback | X-Emby-Token |
| lidarr, readarr | v1 queue totals | API key |
| prowlarr | Indexers and enabled count | API key |
| seerr | Request and pending counts | API key |
| immich | Photos and videos | Server statistics API key |
| portainer | Environments and online count | API key |
| homeassistant | Entities and unavailable count | Long-lived bearer token |
| prometheus | Active targets and up count | Optional bearer token |
| alertmanager | Alerts and active count | Optional bearer token |
| traefik | HTTP routers and enabled count | Optional bearer token |
| [docker](https://docs.docker.com/reference/api/engine/version/v1.57/operations/ContainerList/) | Running and total containers, opted-in labels | Use a restricted read-only proxy that serves GET /containers/json. Never mount the Docker socket. |
| [proxmox](https://pve.proxmox.com/pve-docs/api-viewer/) | Nodes, VM and LXC totals, running guests | Read-only API token value including its ID, without the PVEAPIToken prefix |
| [jellyfin](https://api.jellyfin.org/) | Number of sessions and active media items | API key via X-Emby-Token |
| [plex](https://developer.plex.tv/pms/) | Current stream count | Plex token |
| [pihole](https://docs.pi-hole.net/api/auth/) | Pi-hole v6 queries and blocks | Existing session ID via X-FTL-SID. Renew it when it expires. |
| [adguard](https://github.com/AdguardTeam/AdGuardHome/blob/master/openapi/openapi.yaml) | DNS queries and filtered queries | Basic authentication input in username:password form |
| [sonarr](https://sonarr.tv/docs/api/) and [radarr](https://radarr.video/docs/api/) | Queue size from the v3 API | API key |
| [qbittorrent](https://github.com/qbittorrent/qBittorrent/wiki/API-Key-Authentication-%28%E2%89%A5v5.2.0%29) | Download and upload rates in bytes per second | Bearer API key on qBittorrent 5.2+ |
| json | One to six named numeric values | Optional bearer token |

Credentials require HTTPS except on loopback. TLS certificates are verified. Use the host's trusted CA store. Inside Docker, 127.0.0.1 is the dashboard container. No redirection or login flows are followed. Use plain URLs without user information, query strings or fragments. The connector tests use simulated responses. Check your service version and permissions if results differ.

## Discover Docker apps

The dashboard reads the container list only from a configured Docker source. Add labels to services you want to offer. It never scans network ports or adds discovered links without approval.

```yaml
labels:
  homeops.name: Media library
  homeops.url: https://media.example.org/
```

The manager also understands `homepage.href` and `homepage.name`. Set `homeops.hide: "true"` to exclude a container. An explicit URL takes priority.

To suggest unlabeled apps, set **Docker web origin** to a browser-reachable scheme and hostname, for example `https://apps.example.org`. This is separate from the read-only Docker API address. The dashboard uses published TCP mappings for running containers on common internal web ports. It never probes inferred destinations. Verify the protocol, hostname and port yourself. Use explicit labels for unusual ports or reverse proxy paths. Leave the origin blank to use labels only. Server-managed JSON sources can set `webOrigin` instead.

An administrator reviews links before adding them. Recognized names and URLs suggest local icons. You can change those icons with **Edit apps**. Guest access is a separate permission.

## Custom widgets

Select **Workspace → Dashboards**. Choose a name and the shortcuts you want on the dashboard. Add text notes or select configured sources. Save and switch dashboards using the selector opposite **All apps**. Removing a dashboard preserves the underlying shortcuts. Editing apps works on the full launcher. Dashboards organize content within the same administrator account and do not restrict access.

For a custom metric, set the source type to `json`. Use the exact endpoint as its URL and map display labels to nested numeric fields. For a response like `{"room":{"temp":21.5}}`, use `"fields":{"Room °C":"room.temp"}`. Text, arrays, executable HTML and nonfinite values are not supported. No third-party widgets are downloaded.

## Resource limits and troubleshooting

Up to 24 sources, three concurrent polls, a four-second socket timeout and a 2 MiB response limit per source. Results are cached for 60 seconds while a dashboard is in use. Old results expire after 90 seconds. Only selected metrics and reviewed or labeled links are projected into the private dashboard. Raw responses are discarded.

- **Unauthorized** means the service returned 401 or 403. Check the key and permissions.
- **Offline** means a connection, DNS, timeout or TLS error.
- **Degraded** indicates another HTTP error.
- **Invalid** means the response or configuration did not match the adapter.

See [Contributing](../CONTRIBUTING.md) to propose another mapping or adapter.
