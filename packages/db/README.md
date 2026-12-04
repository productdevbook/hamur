# @hamur/db

The first-party database module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. SQL through one small API, `useDatabase()` with a tagged `sql` whose every value is a bound parameter, on `Bun.SQL` (Postgres, MySQL, SQLite), `bun:sqlite`, `node:sqlite` and Cloudflare D1. No query builder. It has no dependency.

## Install

```sh
bun add @hamur/db
```

Add it to `modules` in `hamur.config.ts` and set the `db` key:

```ts
import { defineConfig, env } from "hamur"
import db from "@hamur/db"

export default defineConfig({
  modules: [db],
  db: { connections: { default: { connector: "bun-sql", url: env("DATABASE_URL") } } },
})
```

`DATABASE_URL` is declared in `app/env.ts` (`defineEnv({ DATABASE_URL: {} })`) and read when the server starts.

## Example

```ts
import { defineHandler } from "hamur/server"
import { useDatabase } from "@hamur/db/server"

export const listTodos = defineHandler({
  method: "GET",
  handler: () => useDatabase().sql`select * from todos where done = ${0} order by id`,
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/db). MIT license.
