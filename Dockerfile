FROM python:3.13-slim
LABEL org.opencontainers.image.source="https://github.com/afshinsb/home-ops"
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY server.py collect.py LICENSE ./
COPY src/*.js src/*.css ./src/
ENV HOME_OPS_ACCESS_DIR=/data/access
COPY src/hosts.py src/access.py src/profile_store.py src/health.py src/integrations.py ./src/
RUN mkdir /data && chown 10001:10001 /data
COPY examples/catalog.json examples/telemetry.json ./examples/
USER 10001:10001
EXPOSE 8080
STOPSIGNAL SIGINT
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/mark.svg', timeout=3).close()"]
ENTRYPOINT ["python", "server.py", "--container"]
CMD ["--setup", "--profile-dir", "/data"]
