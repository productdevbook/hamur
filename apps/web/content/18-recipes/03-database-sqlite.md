# A SQLite database

Goal: a table, a migration that creates it, and handlers that read and write it, with no server to run in development. This is what Nitro's `useDatabase` and NuxtHub's database give a Nuxt app.

1. Add the package and the module:

@include samples/recipes/database-shell.sh

@include samples/recipes/database-config.ts

With no `db.connections.default`, the module gives you the database of the preset: `bun-sqlite` at `.data/db.sqlite` on `bun`, `static` and under `hamur dev`, `node-sqlite` on `node`, and a D1 binding named `DB` on `cloudflare`. `db.migrate: "start"` applies the pending files before the server listens.

2. Write the table in the file `hamur db new create_notes` made in `server/db/migrations/`. A migration is plain SQL, applied once, in number order:

@include samples/recipes/database-migration.sql

3. Keep the queries in functions that take the `Database`. Every `${value}` in a tagged query is a bound parameter, so there is nothing to escape:

@include samples/recipes/database-notes.ts

4. Call them from handlers with `useDatabase()`. A query is awaitable, so a handler can return it:

@include samples/recipes/database-handlers.ts

On `vercel` and `netlify` the build fails until you give `default` a connection, because their file systems do not keep files. For Postgres or MySQL from `bun` use the `bun-sql` connector with `url: env("DATABASE_URL")`; for any other driver, a `client` file.

See also: [Database](/database), [`@hamur/db` reference](/api-reference/db), [Deploy to Cloudflare](/recipes/deploy-cloudflare).
