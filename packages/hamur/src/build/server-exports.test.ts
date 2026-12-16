import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { doorTable, serverExports } from "./functions.ts"
import { buildServer } from "./server.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 60_000
const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const DO = `import { DurableObject } from "cloudflare:workers";\n`
const DOOR = (body: string, imports: string) =>
  `import { defineServer } from "hamur/server";\n${imports}export default defineServer(${body});\n`
const COUNTER = {
  "server/counter.ts": `${DO}export class Counter extends DurableObject {\n  fetch() { return new Response("1"); }\n}\n`,
}
let serial = 0

async function appOf(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const read = async (files: Record<string, string>, config?: string) => {
  const app = await appOf(files, config)
  return serverExports(doorTable(await createContext({ rootDir: app.root }))).map(({ name, exported, durable }) => ({
    name,
    exported,
    durable,
  }))
}

const refusal = (files: Record<string, string>, config?: string) =>
  read(files, config).then(
    () => "",
    (error: Error) => error.message,
  )

test(
  "a class is a Durable Object only when the build reads `extends DurableObject` of cloudflare:workers",
  async () => {
    expect(
      await read({
        "server/index.ts": DOOR(
          `{ exports: { Counter, Aliased, Deep, Fallback, Room, Plain, Other, Made, Pkg: Packaged } }`,
          `import { Counter } from "./counter.ts";\nimport { Aliased } from "./aliased.ts";\nimport { Deep } from "./barrel.ts";\nimport Fallback from "./fallback.ts";\nimport { Room } from "./room.ts";\nimport { Plain } from "./plain.ts";\nimport { Other } from "./other.ts";\nimport { Made } from "./made.ts";\nimport { Packaged } from "some-durable-package";\n`,
        ),
        ...COUNTER,
        "server/aliased.ts": `import { DurableObject as Base } from "cloudflare:workers";\nclass Aliased<T> extends Base<T> {}\nexport { Aliased };\n`,
        "server/barrel.ts": `export * from "./inner.ts";\n`,
        "server/inner.ts": `import { Counter as Deep } from "./counter.ts";\nexport { Deep };\n`,
        "server/fallback.ts": `${DO}export default class Fallback extends DurableObject {}\n`,
        "server/room.ts": `import { WorkerEntrypoint } from "cloudflare:workers";\nexport class Room extends WorkerEntrypoint {}\n`,
        "server/plain.ts": `export class Plain {}\n`,
        "server/other.ts": `import { DurableObject } from "./fake.ts";\nexport class Other extends DurableObject {}\n`,
        "server/fake.ts": `export class DurableObject {}\n`,
        "server/made.ts": `${DO}const make = () => class extends DurableObject {};\nexport const Made = make();\n`,
        "node_modules/some-durable-package/package.json": JSON.stringify({
          name: "some-durable-package",
          type: "module",
          main: "index.js",
        }),
        "node_modules/some-durable-package/index.js": `${DO}export class Packaged extends DurableObject {}\n`,
      }),
    ).toEqual([
      { name: "Counter", exported: "Counter", durable: true },
      { name: "Aliased", exported: "Aliased", durable: true },
      { name: "Deep", exported: "Deep", durable: true },
      { name: "Fallback", exported: "default", durable: true },
      { name: "Room", exported: "Room", durable: false },
      { name: "Plain", exported: "Plain", durable: false },
      { name: "Other", exported: "Other", durable: false },
      { name: "Made", exported: "Made", durable: false },
      { name: "Pkg", exported: "Packaged", durable: false },
    ])
  },
  LOAD_TIMEOUT,
)

test(
  "each refusal of a server exports door fails with its text",
  async () => {
    const door = (body: string, imports = `import { Counter } from "./counter.ts";\n`) => ({
      "server/index.ts": DOOR(body, imports),
      ...COUNTER,
    })
    const literal = `server/index.ts: ${diagnostic("HAMUR_E1158", "exports must be an object literal of imported names; the build reads it")}`
    expect(await refusal(door(`{ exports: { Counter: make() } }`))).toBe(literal)
    expect(await refusal(door(`{ exports: { Counter, Missing } }`))).toBe(literal)
    expect(await refusal(door(`{ exports: list }`, `import { list } from "./counter.ts";\n`))).toBe(literal)
    expect(await refusal(door(`{ exports }`))).toBe(literal)
    expect(await refusal(door(`{ exports: { All } }`, `import * as All from "./counter.ts";\n`))).toBe(literal)
    expect(await refusal(door(`{ exports: { fetch: Counter } }`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1159", "exports.fetch collides with an entry export of the built server; rename it")}`,
    )
    expect(await refusal(door(`{ exports: { default: Counter } }`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1159", "exports.default collides with an entry export of the built server; rename it")}`,
    )
    expect(await refusal(door(`{ exports: { middleware: Counter } }`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1159", "exports.middleware collides with an entry export of the built server; rename it")}`,
    )
    expect(
      await refusal(
        door(`{ exports: { HamurWebSocket } }`, `import { Counter as HamurWebSocket } from "./counter.ts";\n`),
      ),
    ).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1159", "exports.HamurWebSocket collides with an entry export of the built server; rename it")}`,
    )
    expect(await refusal(door(`{ routes: Counter }`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1164", `defineServer has no "routes"; it takes plugins, middleware, handlerMiddleware, exports, fetch, error, render`)}`,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "one name in two doors fails naming both",
  async () => {
    const message = await refusal(
      {
        "server/index.ts": DOOR(`{ exports: { Counter } }`, `import { Counter } from "./counter.ts";\n`),
        ...COUNTER,
        "layers/billing/hamur.config.ts":
          "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
        "layers/billing/server/index.ts": DOOR(`{ exports: { Counter } }`, `import { Counter } from "./counter.ts";\n`),
        "layers/billing/server/counter.ts": `export class Counter {}\n`,
      },
      `import billing from "./layers/billing/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [billing()] }));`,
    )
    expect(message).toBe(
      diagnostic("HAMUR_E1175", `exports "Counter" is exported by server/index.ts and by layer "billing"`),
    )
  },
  LOAD_TIMEOUT,
)

test(
  "on bun the entry re-exports each name beside the default export",
  async () => {
    const app = await appOf({
      "server/index.ts": DOOR(
        `{ exports: { Room, Renamed: Plain } }`,
        `import { Room } from "./room.ts";\nimport { Plain } from "./plain.ts";\n`,
      ),
      "server/room.ts": `export class Room {}\n`,
      "server/plain.ts": `export class Plain {}\n`,
    })
    const hamur = await createContext({ rootDir: app.root, overrides: { preset: "bun" } })
    await buildServer(hamur)
    const server = await import(`${join(app.root, ".output/server/index.mjs")}?v=${serial++}`)
    expect(typeof server.default.fetch).toBe("function")
    expect(server.Room.name).toBe("Room")
    expect(server.Renamed.name).toBe("Plain")
    expect(Object.keys(server).sort()).toEqual(["Renamed", "Room", "default", "fetch", "listen", "renderPage"])
  },
  LOAD_TIMEOUT,
)

test(
  "a Durable Object fails the build on another preset",
  async () => {
    const app = await appOf(
      { "server/index.ts": DOOR(`{ exports: { Counter } }`, `import { Counter } from "./counter.ts";\n`), ...COUNTER },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      `defineServer exports "Counter" is a Durable Object, which the "node" preset cannot run (it runs on: cloudflare)`,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "on cloudflare the worker exports the class and wrangler.json binds it after the app's own bindings",
  async () => {
    const app = await appOf(
      {
        "server/index.ts": DOOR(
          `{ exports: { Counter, ChatRoom } }`,
          `import { Counter } from "./counter.ts";\nimport { ChatRoom } from "./chat.ts";\n`,
        ),
        ...COUNTER,
        "server/chat.ts": `${DO}export class ChatRoom extends DurableObject {}\n`,
        "wrangler.json": JSON.stringify({
          durable_objects: { bindings: [{ name: "REMOTE", class_name: "Remote", script_name: "other" }] },
          migrations: [
            { tag: "v1", new_sqlite_classes: ["Counter"] },
            { tag: "v2", new_classes: ["ChatRoom"] },
          ],
        }),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const wrangler = await Bun.file(join(app.root, ".output/wrangler.json")).json()
    expect(wrangler.durable_objects).toEqual({
      bindings: [
        { name: "REMOTE", class_name: "Remote", script_name: "other" },
        { name: "COUNTER", class_name: "Counter" },
        { name: "CHAT_ROOM", class_name: "ChatRoom" },
      ],
    })
    expect(wrangler.migrations).toEqual([
      { tag: "v1", new_sqlite_classes: ["Counter"] },
      { tag: "v2", new_classes: ["ChatRoom"] },
    ])
    const worker = await Bun.file(join(app.root, ".output/server/index.mjs")).text()
    expect(worker).toMatch(/from\s*"cloudflare:workers"/)
    expect(worker).toMatch(/export\s*\{[^}]*\bCounter\b[^}]*\}/)
    expect(worker).toMatch(/export\s*\{[^}]*\bChatRoom\b[^}]*\}/)
  },
  LOAD_TIMEOUT,
)
