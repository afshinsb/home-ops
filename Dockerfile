FROM python:3.13-slim
LABEL org.opencontainers.image.source="https://github.com/afshinsb/home-ops"
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY server.py collect.py LICENSE ./
COPY src/*.js src/*.css ./src/
ENV HOME_OPS_ACCESS_DIR=/data/access
RUN python -m pip install --no-cache-dir --only-binary=:all: cryptography==49.0.0
COPY src/discovery.py src/studio.py src/vault.py src/hosts.py src/access.py src/profile_store.py src/health.py src/integrations.py ./src/
RUN mkdir /data && chown 10001:10001 /data
COPY examples/catalog.json examples/telemetry.json ./examples/
USER 10001:10001
EXPOSE 8080
STOPSIGNAL SIGINT
HEALTHCHECK --interval=60s --timeout=4s --start-period=15s --start-interval=3s CMD ["python", "-IS", "-c", "import socket; s=socket.create_connection(('127.0.0.1',8080),2); s.sendall(b'GET /healthz HTTP/1.0\\r\\nHost: 127.0.0.1:8080\\r\\n\\r\\n'); raise SystemExit(0 if s.makefile('rb').readline(128).split()[1:2]==[b'200'] else 1)"]
ENTRYPOINT ["python", "server.py", "--container"]
CMD ["--setup", "--profile-dir", "/data"]
