# Deploy to Fly.io

Goal: run the app on a Fly machine. Hamur has no `fly` preset and `hamur deploy` does not call `flyctl`; Fly builds a Dockerfile, and `hamur build --docker` writes one. So this recipe is the [Docker output](/recipes/deploy-docker) with Fly's config around it.

1. Build with `--docker` once, to get the `Dockerfile` and `.dockerignore`, then let Fly describe the app. `fly launch --no-deploy` writes `fly.toml`:

@include samples/recipes/deploy-fly.sh

2. Check `fly.toml`. The image listens on `PORT=3000`, so `internal_port` is 3000. A volume mounted at `/app/.data` keeps the default SQLite file of [`@hamur/db`](/recipes/database-sqlite) and the disk files of `@hamur/blob` across deploys. A volume belongs to one machine, so an app that uses it runs on one machine; for more, use a hosted database and the `s3` blob driver.

@include samples/recipes/fly.toml

3. Set `HAMUR_KEY` as a secret before the first deploy: a built server without it does not start. The last line of the sample is `fly deploy`, which builds the image on Fly.

The `.dockerignore` keeps `.env*` out of the image, so every secret has to be a Fly secret or a variable in `fly.toml`.

See also: [Docker](/deploy/platforms/docker), [Node preset](/deploy/presets/node), [Environment](/environment).
