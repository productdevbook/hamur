# Deploy with Docker

Goal: an image of the app that runs anywhere Docker does.

1. Run `hamur build --docker`. It builds as usual and writes a `Dockerfile` and a `.dockerignore` at the app root. It works with the `bun` and `node` presets; any other preset stops before the build. Copy your `bun.lock` next to `package.json`, since the image installs with `--frozen-lockfile`.
2. Build and run the image. The container listens on port 3000. Pass the app key and every other secret at run time: the `.dockerignore` keeps `.env*` out of the image. A volume on `/app/.data` keeps the development-default SQLite file and the disk blobs.

@include samples/recipes/deploy-docker.sh

3. The image has a `HEALTHCHECK` that requests `/` (over TLS when the config sets `server.https` or the container holds `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`), so an orchestrator can tell a running container from a healthy one.

A `Dockerfile` that exists is never overwritten, so edit the generated one freely: the build prints `Dockerfile exists; left as is`. To run on Node instead of Bun, build with `--preset node`.

See also: [Docker](/deploy/platforms/docker), [Bun preset](/deploy/presets/bun), [Node preset](/deploy/presets/node), [Deploy to Fly.io](/recipes/deploy-fly).
