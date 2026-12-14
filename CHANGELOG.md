# Changelog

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
