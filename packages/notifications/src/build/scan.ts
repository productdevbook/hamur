import { readdirSync, readFileSync } from "node:fs"
import { isAbsolute, join, relative, sep } from "node:path"
import { DiagnosticError } from "hamur/kit"
import { defaultCallKeys } from "hamur/server/internal"
import { HAMUR_E6804 } from "../diagnostics/HAMUR_E6804.ts"
import { CHANNELS, type NotificationChannel } from "../types.ts"
import { HAMUR_E6802 } from "../diagnostics/HAMUR_E6802.ts"
import { HAMUR_E6803 } from "../diagnostics/HAMUR_E6803.ts"
import { HAMUR_E6805 } from "../diagnostics/HAMUR_E6805.ts"
import { HAMUR_E6806 } from "../diagnostics/HAMUR_E6806.ts"
import { HAMUR_E6807 } from "../diagnostics/HAMUR_E6807.ts"
import { HAMUR_E6808 } from "../diagnostics/HAMUR_E6808.ts"

export interface NotificationFile {
  name: string
  file: string
}

export interface NotificationRecord extends NotificationFile {
  channels: NotificationChannel[]
}

/** What the channels of a notification need of the build. */
export interface ChannelSupport {
  mail: boolean
  db: boolean
  publish: boolean
  /** False with `cloudflare.websocket: "worker"`, where `publish` always rejects. */
  topics: boolean
  /** Where the database channel keeps its rows. */
  inbox: { table: string; connection: string }
}

const IGNORED = /\.(?:test|spec|d)\.ts$/
export const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

const slashes = (path: string): string => path.split(sep).join("/")

/** `file` as a message shows it: below `rootDir`, or whole outside it. */
export function shownFile(rootDir: string, file: string): string {
  const path = relative(rootDir, file)
  return slashes(path.startsWith("..") || isAbsolute(path) ? file : path)
}

function filesOf(dir: string, prefix: string): NotificationFile[] {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter(({ name }) => !/^[_.]/.test(name))
    .flatMap((entry) => {
      const file = join(dir, entry.name)
      if (entry.isDirectory()) return filesOf(file, `${prefix}${entry.name}:`)
      if (!entry.isFile() || !entry.name.endsWith(".ts") || IGNORED.test(entry.name)) return []
      return [{ name: prefix + entry.name.slice(0, -".ts".length), file }]
    })
}

/** `notifications/**` of the app's server folder, then each layer's, then those modules `added`; the first of a name wins. */
export function scanNotifications(
  serverDirs: readonly string[],
  added: readonly NotificationFile[] = [],
): NotificationFile[] {
  const found = new Map<string, NotificationFile>()
  for (const dir of serverDirs)
    for (const entry of filesOf(join(dir, "notifications"), ""))
      if (!found.has(entry.name)) found.set(entry.name, entry)
  for (const entry of added) if (!found.has(entry.name)) found.set(entry.name, entry)
  return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** Each notification's channels, read without running it, or the build error of the first file that is wrong. */
export function readNotifications(
  files: readonly NotificationFile[],
  rootDir: string,
  support: ChannelSupport,
): NotificationRecord[] {
  return files.map(({ name, file }) => {
    const shown = shownFile(rootDir, file)
    const bad = name.split(":").find((segment) => !SEGMENT.test(segment))
    if (bad !== undefined) throw new DiagnosticError(HAMUR_E6807, { file: shown, segment: JSON.stringify(bad) })
    const keys = defaultCallKeys(readFileSync(file, "utf8"), "defineNotification", false)
    if (!keys) throw new DiagnosticError(HAMUR_E6802, { file: shown })
    if (keys.includes("...")) throw new DiagnosticError(HAMUR_E6808, { file: shown })
    const channels = CHANNELS.filter((channel) => keys.includes(channel))
    if (!channels.length) throw new DiagnosticError(HAMUR_E6803, { file: shown })
    if (channels.includes("mail") && !support.mail) throw new DiagnosticError(HAMUR_E6804, { place: `${shown}: ` })
    if (channels.includes("database") && !support.db)
      throw new DiagnosticError(HAMUR_E6805, {
        file: shown,
        table: JSON.stringify(support.inbox.table),
        connection: JSON.stringify(support.inbox.connection),
      })
    if (channels.includes("broadcast") && !support.publish)
      throw new DiagnosticError(HAMUR_E6806, { file: shown, need: "a preset that publishes (bun, node, cloudflare)" })
    if (channels.includes("broadcast") && !support.topics)
      throw new DiagnosticError(HAMUR_E6806, { file: shown, need: 'cloudflare.websocket: "durable"' })
    return { name, file, channels }
  })
}

/** `.hamur/types/notifications.d.ts`, the input each notification takes in `HamurNotifications`. */
export function notificationTypes(files: readonly NotificationFile[], typesDir: string): string {
  if (!files.length) return "export {};\n"
  return [
    `type NotificationTypes<T> = T extends { readonly "~types"?: infer Types } ? NonNullable<Types> : never;`,
    "",
    `declare module "@hamur/notifications" {`,
    "  interface HamurNotifications {",
    ...files.map(
      ({ name, file }) =>
        `    ${JSON.stringify(name)}: NotificationTypes<typeof import(${JSON.stringify(slashes(relative(typesDir, file)))}).default>;`,
    ),
    "  }",
    "}",
    "",
    "export {};",
    "",
  ].join("\n")
}
