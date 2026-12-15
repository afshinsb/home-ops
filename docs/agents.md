# Monitor a machine

Start with the installed dashboard. The public demo uses fictional data. No agent is required to launch apps, add service integrations or use your own telemetry feed.

## Connect your first computer

1. Open **Workspace → Hosts → Add host**. Choose a unique name and an optional role such as “File storage”.
2. Select **Create host key** and save the key somewhere private. You can only view it once. Every machine needs its own key.
3. Select **Download agent.py**. Copy the file to the machine you want to monitor. The download is the same script as [collect.py](../collect.py) in the source ZIP.
4. Use Python 3.11 or later. On Linux there are no dependencies. On macOS or Windows install the optional `psutil` package in your Python environment.
5. From the folder containing the downloaded file, run the command below. Paste the key at the prompt. The terminal hides your input.

| Agent on the dashboard machine | Command for the isolated preview |
| --- | --- |
| Linux | `python3 agent.py --server http://127.0.0.1:8160` |
| macOS | `python3 -m pip install psutil`, then `python3 agent.py --server http://127.0.0.1:8160` |
| Windows | `py -3 -m pip install psutil`, then `py -3 agent.py --server http://127.0.0.1:8160` |

Use port **8080** for the standard installation or substitute your configured port. Run the agent on the host OS to measure the machine. Running it in a container can report container filesystems or network interfaces instead.

Click **I saved the key**. The first reading takes about 10 seconds. Use **Refresh hosts** to check the connection. The overview refreshes automatically. Stop with Ctrl+C. Add `--once` to send only one sample for a quick check.

![Host manager showing a connected computer](host-manager.png)

## Connect another machine

The default dashboard listens on loopback. Each machine's loopback address points to itself. For a remote Linux machine with an SSH client, open a tunnel from the monitored machine to your dashboard host. Replace the example account and hostname. Keep the tunnel running.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:8160:127.0.0.1:8160 user@dashboard.example.org
```

In another terminal on the monitored machine, run the agent command above. Use the same port on both sides of the tunnel. The dashboard checks the incoming Host header. For the normal installer, change both occurrences of 8160 to 8080.

If you already operate a trusted HTTPS proxy, forward **only POST /api/agent** to the loopback server with its expected upstream Host header, for example `127.0.0.1:8080`. Preserve the Authorization header and keep credentials out of proxy logs. Supply the external HTTPS origin to `--server`. The agent verifies TLS and does not follow redirects. Keep the dashboard and its administration routes private.

## Keep reporting

For unattended use, save only the key in a file readable by the account running the agent. On Linux or macOS give it mode 600. Use a normal user account. For example, run the following command with your service manager or task scheduler.

```sh
python3 agent.py --server http://127.0.0.1:8160 --token-file /path/to/private/host-key
```

Use absolute paths when scheduling it. The agent retries temporary connection failures. If you replace a key, update the file and restart the agent. A rejected key stops the agent. Replacing or removing a host revokes the previous key immediately.

## What gets stored

Each agent reports CPU load, memory usage, system disk usage, uptime and aggregate receive and transmit rates. The dashboard timestamps readings when they arrive. There are no process names, filenames, addresses, shell commands or hostnames in the sample. The server receives the network connection and your chosen display name.

- **Waiting** means no sample has arrived since registration, key replacement or dashboard restart.
- **Connected** means the latest report is at most 45 seconds old. This does not establish that every service on the computer is healthy.
- **Offline** means a report is overdue. The dashboard clears the old numbers and keeps the time of the last report.

Up to 64 agents can register alongside read-only catalog hosts. Registrations and key hashes live in `agents.json` in the private profile directory. Only the latest sample for each host is held in memory. The portable dashboard export excludes agent registrations. Back up the profile volume separately. Treat each key like a password. Its only purpose is to submit numeric readings for its own machine.
