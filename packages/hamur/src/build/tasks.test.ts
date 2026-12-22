import { afterEach, expect, test } from "bun:test"
import { mkdir, realpath, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import * as kit from "../kit/index.ts"
import type { HamurConfig } from "../config/types.ts"
import { build } from "./build.ts"
import { createContext, rescanSources } from "./context.ts"
import { scheduledTaskTable, taskRootId, tasksModule } from "./tasks.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const REPO = join(import.meta.dir, "../../../..")
const PAGE = `export default () => "page";`
const task = (body = "") =>
  `import { defineTask } from "hamur/server";\nexport default defineTask({ ${body}run: () => 1 });\n`

const IMPORT_ENV = `import { env } from "hamur";\n`
const TOKEN_ENV = `import { defineEnv } from "hamur";\nexport default defineEnv({ TASKS_TOKEN: {} });\n`

async function context(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  overrides?: HamurConfig,
) {
  const app = await createApp({ "app/pages/index.ts": PAGE, ...files }, config)
  apps.push(app)
  return { app, run: () => createContext({ rootDir: app.root, overrides }) }
}

test("a task's name is its path below server/tasks with / as :, index not special; tests, declarations and _ or . names are skipped", async () => {
  const { app, run } = await context({
    "server/tasks/db/seed.ts": task(`description: "Insert demo rows", `),
    "server/tasks/db/index.mts": task(),
    "server/tasks/report.js": task(`"description": 'Weekly \\'report\\'\\n', `),
    "server/tasks/cache-warm_2.mjs": task("description: `warm`, "),
    "server/tasks/report.test.ts": "throw 1;",
    "server/tasks/types.d.ts": "export {};",
    "server/tasks/_shared.ts": "export const x = 1;",
    "server/tasks/_lib/x.ts": "export const x = 1;",
    "server/tasks/.hidden/x.ts": "export const x = 1;",
    "server/tasks/notes.md": "# notes",
  })
  const hamur = await run()
  expect(hamur.tasks).toEqual([
    { name: "cache-warm_2", file: join(app.root, "server/tasks/cache-warm_2.mjs"), description: "warm" },
    { name: "db:index", file: join(app.root, "server/tasks/db/index.mts") },
    { name: "db:seed", file: join(app.root, "server/tasks/db/seed.ts"), description: "Insert demo rows" },
    { name: "report", file: join(app.root, "server/tasks/report.js"), description: "Weekly 'report'\n" },
  ])
  expect(tasksModule(hamur, "server")).toBe(
    [
      "export default [",
      `  { name: "cache-warm_2", description: "warm", load: () => import(${JSON.stringify(join(app.root, "server/tasks/cache-warm_2.mjs"))}) },`,
      `  { name: "db:index", load: () => import(${JSON.stringify(join(app.root, "server/tasks/db/index.mts"))}) },`,
      `  { name: "db:seed", description: "Insert demo rows", load: () => import(${JSON.stringify(join(app.root, "server/tasks/db/seed.ts"))}) },`,
      `  { name: "report", description: "Weekly 'report'\\n", load: () => import(${JSON.stringify(join(app.root, "server/tasks/report.js"))}) },`,
      "];",
      "",
    ].join("\n"),
  )
  expect(tasksModule(hamur, "client")).toBe("export default [];\n")
})

test("two files of one name, a bad segment and each unreadable definition fail at createContext with the design's message", async () => {
  const cases: Array<[Record<string, string>, string]> = [
    [
      { "server/tasks/db/seed.ts": task(), "server/tasks/db/seed.mts": task() },
      'Task "db:seed" is defined twice: server/tasks/db/seed.mts and server/tasks/db/seed.ts',
    ],
    [
      { "server/tasks/My Task.ts": task() },
      'server/tasks/My Task.ts: HAMUR_E1094 a task name segment holds A-Z, a-z, 0-9, _ and - (got "My Task")',
    ],
    [
      { "server/tasks/a.b.ts": task() },
      'server/tasks/a.b.ts: HAMUR_E1094 a task name segment holds A-Z, a-z, 0-9, _ and - (got "a.b")',
    ],
    [
      { "server/tasks/report.ts": `export const report = 1;` },
      "server/tasks/report.ts must default-export defineTask({ ... })",
    ],
    [
      {
        "server/tasks/report.ts": `import { defineTask } from "hamur/server";\nconst options = { run: () => 1 };\nexport default defineTask(options);`,
      },
      "server/tasks/report.ts: HAMUR_E1091 defineTask needs an object literal",
    ],
    [
      {
        "server/tasks/report.ts": `import { defineTask } from "hamur/server";\nconst shared = {};\nexport default defineTask({ ...shared, run: () => 1 });`,
      },
      "server/tasks/report.ts: HAMUR_E1092 the options of defineTask are written out, not spread",
    ],
    [
      {
        "server/tasks/report.ts": `import { defineTask } from "hamur/server";\nconst d = "x";\nexport default defineTask({ description: d, run: () => 1 });`,
      },
      "server/tasks/report.ts: HAMUR_E1093 description must be a string literal; the build reads it",
    ],
    [
      { "server/tasks/report.ts": task("description: `a ${1}`, ") },
      "server/tasks/report.ts: HAMUR_E1093 description must be a string literal; the build reads it",
    ],
  ]
  for (const [files, message] of cases) {
    const { run } = await context(files)
    await expect(run()).rejects.toThrow(message)
  }
})

test("a layer's task of the app's name is replaced by the app's; a module's task joins the table, and one of a taken name fails", async () => {
  const { app } = await context(
    {
      "server/tasks/db/seed.ts": task(`description: "app", `),
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/server/tasks/db/seed.ts": task(`description: "layer", `),
      "layers/base/server/tasks/db/migrate.ts": task(`description: "layer migrate", `),
      "modules/db/vacuum.ts": task(`description: "module", `),
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
  )
  const module = (name: string) =>
    kit.defineModule({
      meta: { name: "@hamur/db" },
      setup: () => kit.addTask({ name, file: join(app.root, "modules/db/vacuum.ts") }),
    })
  const hamur = await createContext({ rootDir: app.root, overrides: { use: [module("db:vacuum")()] } })
  expect(hamur.tasks.map(({ name, description }) => [name, description])).toEqual([
    ["db:seed", "app"],
    ["db:migrate", "layer migrate"],
    ["db:vacuum", "module"],
  ])
  await expect(createContext({ rootDir: app.root, overrides: { use: [module("db:migrate")()] } })).rejects.toThrow(
    'Task "db:migrate" is defined twice: module @hamur/db and layers/base/server/tasks/db/migrate.ts',
  )
  await app.write("server/tasks/report.ts", task())
  await rescanSources(hamur)
  expect(hamur.tasks.map(({ name }) => name)).toEqual(["db:seed", "report", "db:migrate", "db:vacuum"])
})

test("addTask checks the name and the file", async () => {
  const { app } = await context({})
  const add = (input: { name: string; file: string }) =>
    createContext({ rootDir: app.root, overrides: { use: [kit.defineModule({ setup: () => kit.addTask(input) })()] } })
  await expect(add({ name: "db:My Task", file: join(app.root, "t.ts") })).rejects.toThrow(
    'hamur/kit: addTask name "db:My Task" must have segments of A-Z, a-z, 0-9, _ and - only (got "My Task")',
  )
  await expect(add({ name: "db:seed", file: "tasks/seed.ts" })).rejects.toThrow(
    'hamur/kit: addTask file "tasks/seed.ts" must be an absolute .ts path',
  )
})

test("scheduledTasks is checked at createContext: its shape, each expression and each task name, one line per problem", async () => {
  const files = { "server/tasks/report.ts": task(), "server/tasks/cache/warm.ts": task() }
  const cases: Array<[unknown, string]> = [
    [["@daily"], "scheduledTasks must be an object of cron expressions to task names (got an array)"],
    [
      { "*/61 * * * *": "report" },
      'scheduledTasks: "*/61 * * * *" is not a cron expression: minute 61 is out of range (0-59)',
    ],
    [
      { "0 */5 * * * *": "report" },
      'scheduledTasks: "0 */5 * * * *" has 6 fields; Hamur schedules use 5 (minute hour day month weekday)',
    ],
    [{ "0 0 30 2 *": "report" }, 'scheduledTasks: "0 0 30 2 *" never runs'],
    [{ "@daily": 3 }, 'scheduledTasks["@daily"] must be a task name or a list of task names (got 3)'],
    [
      { "@daily": ["report", "reprot"], "@hourly": "cache:warm" },
      'scheduledTasks["@daily"]: no task named "reprot" (tasks: cache:warm, report)',
    ],
    [
      { "@daily": "x", "0 9 * * Monday": "report" },
      'scheduledTasks["@daily"]: no task named "x" (tasks: cache:warm, report)\nscheduledTasks: "0 9 * * Monday" is not a cron expression: weekday "Monday" is not a number or a name (SUN-SAT)',
    ],
  ]
  for (const [scheduledTasks, message] of cases) {
    const { run } = await context(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", scheduledTasks: ${JSON.stringify(scheduledTasks)} }));`,
    )
    await expect(run()).rejects.toThrow(message)
  }
  const { app, run } = await context(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", scheduledTasks: { "@weekly": ["cache:warm", "report"], "0 9 * * MON": "report" } }));`,
  )
  const hamur = await run()
  expect(scheduledTaskTable(hamur)).toEqual([
    { cron: "@weekly", schedule: "0 0 * * 0", tasks: ["cache:warm", "report"] },
    { cron: "0 9 * * MON", schedule: "0 9 * * 1", tasks: ["report"] },
  ])
  await rm(join(app.root, "server/tasks/cache/warm.ts"))
  await expect(rescanSources(hamur)).rejects.toThrow(
    'scheduledTasks["@weekly"]: no task named "cache:warm" (tasks: report)',
  )
  expect(hamur.tasks.map(({ name }) => name)).toEqual(["cache:warm", "report"])
})

test("typegen writes HamurTasks from each task's default export; runTask checks the name and payload with tsc, and scheduledTasks takes task names", async () => {
  const { app, run } = await context({
    "server/index.ts": "",
    "server/tasks/echo.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: (payload: { a: number }) => ({ echoed: payload.a }) });\n`,
    "server/tasks/db/seed.ts": [
      `import { defineTask, type StandardSchemaV1 } from "hamur/server";`,
      `declare const count: StandardSchemaV1<{ count: number } | undefined, { count: number }>;`,
      `export default defineTask({ description: "Seed", input: count, run: (payload) => ({ inserted: payload.count }) });`,
      "",
    ].join("\n"),
  })
  await run()
  expect(await Bun.file(join(app.root, ".hamur/types/tasks.d.ts")).text()).toBe(
    [
      `import type { TaskTypes } from "hamur/server";`,
      `declare module "hamur/server" {`,
      "  interface HamurTasks {",
      `    "db:seed": TaskTypes<typeof import("../../server/tasks/db/seed").default>;`,
      `    "echo": TaskTypes<typeof import("../../server/tasks/echo").default>;`,
      "  }",
      "}",
      "",
    ].join("\n"),
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  await app.write(
    "server/checks.ts",
    [
      `import { runTask } from "hamur/server";`,
      `export const a: Promise<{ echoed: number }> = runTask("echo", { a: 1 });`,
      `export const b: Promise<{ inserted: number }> = runTask("db:seed");`,
      `export const c = runTask("db:seed", { count: 3 });`,
      `export const d = runTask("ech", { a: 1 });`,
      `export const e = runTask("db:seed", { count: "3" });`,
      `export const f = runTask("echo");`,
      `import type { HamurConfig } from "hamur";`,
      `export const g: HamurConfig = { scheduledTasks: { "@daily": ["echo", "db:seed"], "0 9 * * 1": "echo" } };`,
      `export const h: HamurConfig = { scheduledTasks: { "@daily": "ech" } };`,
      "",
    ].join("\n"),
  )
  const root = await realpath(app.root)
  const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "-p", join(root, ".hamur/tsconfig.json")], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  })
  const output = await new Response(child.stdout).text()
  const errors = output
    .split("\n")
    .filter((line) => line.includes("error TS"))
    .map((line) => line.replace(/^(\S+)\((\d+),\d+\): error (TS\d+).*$/, "$1:$2 $3"))
  expect({ code: await child.exited, errors }).toEqual({
    code: 1,
    errors: [
      "server/checks.ts:5 TS2345",
      "server/checks.ts:6 TS2322",
      "server/checks.ts:7 TS2554",
      "server/checks.ts:10 TS2820",
    ],
  })
}, 120_000)

test('tasks.http.token takes env("NAME") only, and tasks.runOnStart names known tasks', async () => {
  const files = { "server/tasks/db/seed.ts": task(), "server/tasks/report.ts": task(), "app/env.ts": TOKEN_ENV }
  const cases: Array<[string, string]> = [
    [
      `{ http: { token: "s3cret-s3cret-s3cret-s3cret-s3cret" } }`,
      'tasks.http.token must be env("NAME"); a token in the config file ends up in the repository',
    ],
    [
      `{ http: { token: { runtimeConfig: "tasksToken" } } }`,
      'tasks.http.token: { runtimeConfig } was removed; write env("NAME")',
    ],
    [`{ http: {} }`, 'tasks.http.token must be env("NAME"); a token in the config file ends up in the repository'],
    [
      `{ http: { token: env("TASKS_TOKN") } }`,
      'tasks.http.token reads env "TASKS_TOKN", which app/env.ts does not declare',
    ],
    [`{ runOnStart: "db:seed" }`, 'tasks.runOnStart must be a list of task names (got "db:seed")'],
    [`{ retry: {} }`, "tasks.retry is not an option"],
    [`{ runOnStart: ["db:seed", "db:sed"] }`, 'tasks.runOnStart: no task named "db:sed" (tasks: db:seed, report)'],
  ]
  for (const [tasks, message] of cases) {
    const { run } = await context(
      files,
      `${IMPORT_ENV}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", tasks: ${tasks} }));`,
    )
    await expect(run()).rejects.toThrow(message)
  }
  const { run } = await context(
    files,
    `${IMPORT_ENV}import { defineConfig } from "hamur";\nexport default defineConfig(({ dev }) => ({ framework: "fake", tasks: { http: { token: env("TASKS_TOKEN") }, ...(dev ? { runOnStart: ["db:seed"] } : {}) } }));`,
  )
  const hamur = await run()
  expect(hamur.options.tasks).toEqual({ http: { token: { "~env": "TASKS_TOKEN" } }, runOnStart: [] })
})

test("a bun or node entry runs tasks.runOnStart after ready() and before serve, skipped in a prerender; static runs it always; tasks.http reaches the handler", async () => {
  const files = { "server/tasks/db/seed.ts": task(), "server/tasks/report.ts": task(), "app/env.ts": TOKEN_ENV }
  const entry = async (preset: string, tasks = `{ runOnStart: ["db:seed", "report"] }`) => {
    const { run } = await context(
      files,
      `${IMPORT_ENV}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, tasks: ${tasks} }));`,
    )
    return (await run()).vfs.source("#hamur/server-entry", "server")
  }
  const bun = await entry("bun")
  expect(bun.indexOf("await handler.ready();")).toBeLessThan(
    bun.indexOf('if (!isPrerenderServer()) await runOnStart(["db:seed","report"]);'),
  )
  expect(bun.indexOf('await runOnStart(["db:seed","report"]);')).toBeLessThan(
    bun.indexOf("serve(handler, __hamurServeOptions)"),
  )
  expect(await entry("node")).toContain(
    'if (!isPrerenderServer() && process.env.HAMUR_CLUSTER_WORKER !== "1") await runOnStart(["db:seed","report"]);',
  )
  const statik = await entry("static")
  expect(statik).toContain('\nawait runOnStart(["db:seed","report"]);')
  expect(statik).not.toContain("isPrerenderServer")
  expect(await entry("bun", "{}")).not.toContain("runOnStart")
  expect(await entry("bun", `{ http: { token: env("TASKS_TOKEN") } }`)).toContain(
    `taskEndpoint: {"http":{"token":{"~env":"TASKS_TOKEN"}}}`,
  )
})

test("x-hamur-root is 16 hex digits of the SHA-256 of the root's real path", async () => {
  const { app } = await context({})
  const linked = `${app.root}-link`
  await symlink(app.root, linked)
  try {
    const real = await realpath(app.root)
    expect(taskRootId(app.root)).toBe(new Bun.CryptoHasher("sha256").update(real).digest("hex").slice(0, 16))
    expect(taskRootId(linked)).toBe(taskRootId(app.root))
  } finally {
    await rm(linked)
  }
})

test("on static tasks.runOnStart runs once in the build, before the prerender writes the pages", async () => {
  const { app, run } = await context(
    { "server/tasks/db/seed.ts": task() },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", tasks: { runOnStart: ["db:seed"] } }));`,
  )
  await app.write(
    "server/tasks/db/seed.ts",
    `import { defineTask } from "hamur/server";\nimport { appendFile } from "node:fs/promises";\nexport default defineTask({ run: () => appendFile(${JSON.stringify(join(app.root, "seeded.txt"))}, "seed\\n") });\n`,
  )
  const hamur = await run()
  await build(hamur)
  expect(await Bun.file(join(app.root, "seeded.txt")).text()).toBe("seed\n")
  const page = await Bun.file(join(app.root, ".output/public/index.html")).stat()
  const seeded = await Bun.file(join(app.root, "seeded.txt")).stat()
  expect(seeded.mtimeMs).toBeLessThanOrEqual(page.mtimeMs)
})
