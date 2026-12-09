import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { byTime } from "../transports/outbox.ts"

/** The `.json` the outbox writes next to each `.eml`. */
export interface OutboxRecord {
  id: string
  date: string
  from: string
  to: string[]
  cc: string[]
  bcc: string[]
  subject: string
  template?: string
  html: string
  text: string
  headers: Record<string, string>
  attachments: Array<{ filename: string; contentType: string; size: number }>
}

/** What the `mail` tab's list and the `devtools:mail` push carry of one message; `name` is the file stem. */
export interface MailSummary {
  name: string
  date: string
  from: string
  to: string[]
  subject: string
  template?: string
}

const names = (dir: string): Promise<string[]> => readdir(dir).catch(() => [])

/** The outbox newest first. */
export async function listOutbox(dir: string): Promise<MailSummary[]> {
  const stems = byTime(
    (await names(dir)).filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -".json".length)),
  ).reverse()
  const summaries = await Promise.all(
    stems.map(async (name): Promise<MailSummary | undefined> => {
      try {
        const record = JSON.parse(await readFile(join(dir, `${name}.json`), "utf8")) as OutboxRecord
        const { date, from, to, subject, template } = record
        return { name, date, from, to, subject, ...(template === undefined ? {} : { template }) }
      } catch {
        return undefined
      }
    }),
  )
  return summaries.filter((summary): summary is MailSummary => summary !== undefined)
}

/** One message; `name` must be a stem the directory lists, so nothing outside the outbox is read. */
export async function readOutbox(
  dir: string,
  name: string,
): Promise<{ record: OutboxRecord; eml: string } | undefined> {
  const files = await names(dir)
  if (!files.includes(`${name}.json`) || !files.includes(`${name}.eml`)) return undefined
  try {
    const [record, eml] = await Promise.all([
      readFile(join(dir, `${name}.json`), "utf8").then((text) => JSON.parse(text) as OutboxRecord),
      readFile(join(dir, `${name}.eml`), "utf8"),
    ])
    return { record, eml }
  } catch {
    return undefined
  }
}
