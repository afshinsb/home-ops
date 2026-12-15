# Contributing to HOME OPS

A small contribution can be a sample dashboard, a connector fixture, a bug report or a change to the application. Open an [issue](https://github.com/afshinsb/home-ops/issues) to describe the version, installation method and expected behavior. Use made-up names and synthetic readings. Keep credentials, private links, IP addresses, raw logs and profile exports out of issues and pull requests.

## Try a change

Use Python 3.11 or newer with the standard library. Run `python3 server.py --demo` for the fictional demo. For private features start `python3 server.py --setup` in a disposable checkout and pair locally using the [admin guide](docs/guide.md#administration). Run `python3 -m unittest discover -s tests -v`. Check interface changes on mobile and desktop and include a screenshot with fictional data.

## Add an integration

1. See whether a [numeric JSON mapping](docs/integrations.md) already covers the service. A small example is often enough.
2. For a new adapter, register the type and fixed GET path in `src/integrations.py`. Keep credentials server-side. Never accept a target or arbitrary request headers from a browser.
3. Project just the numeric metrics the dashboard needs. Handle unexpected responses without printing upstream data. Keep the size limit, timeouts and shared cache.
4. Add a synthetic response to `tests/test_integrations.py`, update the sample and document required permissions and supported API versions.
5. Open a pull request against main. Describe the benefit, test coverage and any new network requests. Do not add runtime dependencies without discussing them first.

Contributions are reviewed as source changes. HOME OPS does not download plugins or run user-supplied code.
