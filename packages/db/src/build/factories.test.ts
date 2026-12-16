import { Database } from "bun:sqlite"
import { diagnostic } from "hamur/server/internal"
import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const BIN = join(import.meta.dir, "../../../hamur/bin/hamur.ts")
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const INIT =
  "create table users (id integer primary key, email text not null unique, name text not null, role text not null);\n"

const USERS = `import { defineFactory } from "@hamur/db/server";

export default defineFactory((n, fake) => ({ email: fake.email(n), name: fake.name(), role: "member" }));
`

const SEED = `import { defineTask } from "hamur/server";
import { factory } from "@hamur/db/server";

export default defineTask({
  description: "Seed the users",
  async run() {
    return (await factory("users").create(3, { role: "admin" })).length;
  },
});
`

const ROUTES = `import { defineHandler } from "hamur/server";
import { factory, useDatabase } from "@hamur/db/server";

export const make = defineHandler({
  route: "/make",
  method: "GET",
  raw: true,
  handler: () => factory("users").make(3),
});

export const create = defineHandler({
  route: "/create",
  method: "POST",
  raw: true,
  async handler() {
    await useDatabase().exec("create table if not exists users (id integer primary key, email text not null unique, name text not null, role text not null)");
    return factory("users").create(2);
  },
});

export const missing = defineHandler({
  route: "/missing",
  method: "GET",
  raw: true,
  handler() {
    try {
      factory("posts");
    } catch (error) {
      return { message: (error as Error).message };
    }
  },
});
`

const PLAIN = `import { defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const count = defineHandler({
  route: "/count",
  method: "GET",
  raw: true,
  handler: () => useDatabase().sql\`select 1 as n\`,
});
`

async function appOf(files: Record<string, string>, db = "{ migrate: false }"): Promise<FakeApp> {
  const config = `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [db(${db})] }));`
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const buildError = (app: FakeApp) =>
  createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )

async function bundleText(app: FakeApp): Promise<string> {
  const files = await Array.fromAsync(
    new Bun.Glob("**/*.{mjs,js}").scan({ cwd: join(app.root, ".output/server"), onlyFiles: true }),
  )
  return (await Promise.all(files.map((file) => Bun.file(join(app.root, ".output/server", file)).text()))).join("\n")
}

async function hamur(root: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, BIN, ...args, root], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  return { code, out: out.trim(), err: err.trim() }
}

test(
  "a file for a table the migrations do not create fails the build, with the nearest table named",
  async () => {
    const app = await appOf({
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/factories/user.ts": USERS,
      "server/db/factories/zzz.ts": USERS,
    })
    const message = await buildError(app)
    expect(message).toContain('server/db/factories/user.ts: db "default" has no table "user" (did you mean "users"?)')
    expect(message).toContain('server/db/factories/zzz.ts: db "default" has no table "zzz"')
    expect(message).not.toContain('"zzz" (did you mean')
  },
  TIMEOUT,
)

test(
  "a folder that is not a connection fails the build, and one file for the same table twice names both",
  async () => {
    const app = await appOf({
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/factories/analytics/events.ts": USERS,
      "server/db/factories/users.ts": USERS,
      "server/db/factories/users.mts": USERS,
    })
    const message = await buildError(app)
    expect(message).toContain('server/db/factories/analytics: db.connections has no connection "analytics"')
    expect(message).toContain(
      'server/db/factories/users.mts and server/db/factories/users.ts both write the factory of "users"',
    )
  },
  TIMEOUT,
)

test(
  "factory(table) with no file says where to write it; a bundle that imports factory returns the same rows on every run and follows HAMUR_FAKE_SEED",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { make, create, missing } from "./routes.ts";\n`,
      "server/routes.ts": ROUTES,
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/migrations/0002_posts.sql": "create table posts (id integer primary key, title text not null);\n",
      "server/db/factories/users.ts": USERS,
      "server/db/factories/_helper.ts": "export const ignored = true;\n",
      "server/db/factories/users.test.ts": "throw new Error('a test file is not a factory');\n",
    })
    await build(await createContext({ rootDir: app.root }))
    const read = async (env: Record<string, string>) => {
      const served = await serveOutput(app.root, "bun", env)
      try {
        return await fetch(`${served.origin}/make`).then((response) => response.json())
      } finally {
        await served.stop()
      }
    }
    const first = (await read({})) as Array<{ email: string; name: string; role: string }>
    expect(first.map((row) => row.email.replace(/^[a-z]+/, ""))).toEqual([
      "1@example.com",
      "2@example.com",
      "3@example.com",
    ])
    expect(first.every((row) => row.role === "member")).toBe(true)
    expect(await read({})).toEqual(first)
    expect(await read({ HAMUR_FAKE_SEED: "2" })).not.toEqual(first)

    const served = await serveOutput(app.root, "bun")
    try {
      expect(await fetch(`${served.origin}/missing`).then((response) => response.json())).toEqual({
        message: diagnostic(
          {
            code: "HAMUR_E5540",
            message: 'No factory for "posts" in db "default"; write server/db/factories/posts.ts',
          },
          {},
        ),
      })
      const rows = (await fetch(`${served.origin}/create`, { method: "POST" }).then((response) =>
        response.json(),
      )) as Array<{
        id: number
        email: string
      }>
      expect(rows.map((row) => row.id)).toEqual([1, 2])
      expect(rows.map((row) => row.email)).toEqual(first.slice(0, 2).map((row) => row.email))
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "a server bundle that never imports a factory holds none of fake's lists; one that does holds them",
  async () => {
    const plain = await appOf({
      "server/index.ts": `export { count } from "./count.ts";\n`,
      "server/count.ts": PLAIN,
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/factories/users.ts": USERS,
    })
    await build(await createContext({ rootDir: plain.root }))
    const without = await bundleText(plain)
    expect(without.length).toBeGreaterThan(0)
    for (const word of ["Almeida", "Kowalski", "zephyr", "saffron"]) expect(without).not.toContain(word)

    const used = await appOf({
      "server/index.ts": `export { make, create, missing } from "./routes.ts";\n`,
      "server/routes.ts": ROUTES,
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/factories/users.ts": USERS,
    })
    await build(await createContext({ rootDir: used.root }))
    const withFactory = await bundleText(used)
    for (const word of ["Almeida", "Kowalski", "zephyr", "saffron"]) expect(withFactory).toContain(word)
  },
  TIMEOUT,
)

test(
  "hamur task run db:seed runs a seeder that calls a factory against the migrated database",
  async () => {
    const app = await appOf({
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/factories/users.ts": USERS,
      "server/tasks/db/seed.ts": SEED,
    })
    expect((await hamur(app.root, "db", "migrate")).code).toBe(0)
    const run = await hamur(app.root, "task", "run", "db:seed")
    expect([run.code, run.out]).toEqual([0, "3"])
    const file = new Database(join(app.root, ".data/db.sqlite"), { readonly: true })
    try {
      const rows = file.query("select id, email, role from users order by id").all() as Array<{
        id: number
        email: string
        role: string
      }>
      expect(rows.map((row) => [row.id, row.role])).toEqual([
        [1, "admin"],
        [2, "admin"],
        [3, "admin"],
      ])
      expect(rows.map((row) => row.email.replace(/^[a-z]+/, ""))).toEqual([
        "1@example.com",
        "2@example.com",
        "3@example.com",
      ])
    } finally {
      file.close()
    }
  },
  TIMEOUT,
)
