import { rmSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import {
  addTask,
  addTemplate,
  addTypeTemplate,
  createResolver,
  DiagnosticError,
  hasModule,
  useInstalledModules,
  type HamurContext,
} from "hamur/kit"
import type { ResolvedNotificationsOptions } from "../options.ts"
import type { NotificationChannel } from "../types.ts"
import { notificationTypes, readNotifications, scanNotifications, type NotificationRecord } from "./scan.ts"

const SERVER = "@hamur/notifications/server"
/** The presets that publish; `hamur dev` runs on Bun whatever the preset. */
const PUBLISH = new Set(["bun", "node", "cloudflare"])

/** The columns of the app's table. */
const COLUMNS = ["id", "recipient_type", "recipient_id", "notification", "data", "read_at", "created_at"]

type TableProblem = (
  hamur: HamurContext,
  options: { connection: string; table: string; columns: readonly string[] },
) => Promise<string | undefined>

const uses = (notifications: readonly NotificationRecord[], channel: NotificationChannel): boolean =>
  notifications.some(({ channels }) => channels.includes(channel))

/** The import guard, the task, the types, the build checks and `#hamur/notifications/config`. */
export function setupNotifications(options: ResolvedNotificationsOptions, hamur: HamurContext): void {
  const { dev, preset, cloudflare, rootDir, buildDir } = hamur.options
  const testBuild = process.env.HAMUR_TEST_BUILD === "1"
  const recordFile = join(buildDir, "notifications.jsonl")
  if (testBuild) rmSync(recordFile, { force: true })

  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  const r = createResolver(import.meta.url)
  addTask({ name: "notifications:deliver", file: r.resolve("../server/task.ts") })

  const serverDirs = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)]
  const { table, connection } = options
  const support = {
    mail: false,
    db: false,
    publish: dev || PUBLISH.has(preset),
    topics: dev || preset !== "cloudflare" || cloudflare.websocket !== "worker",
    inbox: { table, connection },
  }
  let dbDir = rootDir
  hamur.hooks.hook("modules:done", () => {
    support.mail = hasModule("@hamur/mail")
    support.db = hasModule("@hamur/db")
    // a layer may install it where the app's root does not reach, so its entries are resolved from the module's own file
    const file = useInstalledModules().find(({ name }) => name === "db")?.file
    if (file !== undefined) dbDir = dirname(file)
  })
  const read = (found = support): NotificationRecord[] =>
    readNotifications(scanNotifications(serverDirs), rootDir, found)
  hamur.hooks.hook("build:before", async () => {
    if (!uses(read(), "database")) return
    const { tableProblem } = (await import(Bun.resolveSync("@hamur/db/cli", dbDir))) as { tableProblem: TableProblem }
    if (await tableProblem(hamur, { connection, table, columns: [] })) read({ ...support, db: false })
    const problem = await tableProblem(hamur, { connection, table, columns: COLUMNS })
    if (problem) throw new DiagnosticError("HAMUR_E6809", `@hamur/notifications: ${problem}`)
  })
  hamur.hooks.hook("dev:change", (change) => {
    if (serverDirs.some((dir) => !relative(join(dir, "notifications"), change.file).startsWith("..")))
      change.rebuildServer = true
  })

  addTypeTemplate({
    filename: "notifications.d.ts",
    getContents: () => notificationTypes(scanNotifications(serverDirs), join(buildDir, "types")),
  })
  addTemplate({
    filename: "notifications/database",
    getContents: (_hamur, module) =>
      support.db
        ? `import { cursorQuery, useDatabase } from ${JSON.stringify(module.importPath(Bun.resolveSync("@hamur/db/server", dbDir)))};
import { createInbox } from ${JSON.stringify(module.importPath(r.resolve("../server/inbox.ts")))};
export const inbox = createInbox(() => useDatabase(${JSON.stringify(connection)}), cursorQuery, ${JSON.stringify(table)});
`
        : "export {};\n",
  })
  addTemplate({
    filename: "notifications/config",
    getContents: (_hamur, module) => {
      const notifications = read()
      const entries = notifications.map(
        ({ name, file }) => `  ${JSON.stringify(name)}: () => import(${JSON.stringify(module.importPath(file))}),\n`,
      )
      return [
        `export const queue = ${options.queue};`,
        `export const webhook = ${JSON.stringify(options.webhook)};`,
        `export const notifications = {\n${entries.join("")}};`,
        `export const loadMail = ${uses(notifications, "mail") ? `() => import("#hamur/mail/deliver")` : "undefined"};`,
        `export const loadDatabase = ${uses(notifications, "database") ? `() => import("#hamur/notifications/database")` : "undefined"};`,
        `export const loadBroadcast = ${uses(notifications, "broadcast") ? `() => import(${JSON.stringify(module.importPath(r.resolve("../server/broadcast.ts")))})` : "undefined"};`,
        `export const loadRecord = ${testBuild ? `() => import(${JSON.stringify(module.importPath(r.resolve("../server/record.ts")))})` : "undefined"};`,
        `export const recordFile = ${JSON.stringify(testBuild ? recordFile : "")};`,
        "",
      ].join("\n")
    },
  })
}
