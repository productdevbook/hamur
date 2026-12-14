import { DiagnosticError } from "hamur/server/internal"
import { readdir, readFile, rm } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { useTestContext } from "hamur/test"
import { useTestLoader } from "hamur/test/internal"
import { byTime } from "./transports/outbox.ts"
import { HAMUR_E6716 } from "./diagnostics/HAMUR_E6716.ts"

/** One `.json` of the outbox. */
export interface MailRecord {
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

export interface SentMailOptions {
  /** The outbox directory; default the one of the test app or of the test preload. */
  dir?: string
}

async function outboxDir(options: SentMailOptions | undefined): Promise<string> {
  if (options?.dir !== undefined) return resolve(options.dir)
  try {
    return join(dirname(useTestContext().outputDir), ".hamur", "mail")
  } catch {}
  try {
    return join((await useTestLoader()).hamur.options.buildDir, "mail")
  } catch (error) {
    throw new DiagnosticError(
      HAMUR_E6716,
      {
        text: "@hamur/mail/test: no outbox to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
      },
      { cause: error },
    )
  }
}

async function names(dir: string): Promise<string[]> {
  try {
    return await readdir(dir)
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return []
    throw error
  }
}

/** The messages in the outbox, oldest first. */
export async function sentMail(options?: SentMailOptions): Promise<MailRecord[]> {
  const dir = await outboxDir(options)
  return Promise.all(
    byTime((await names(dir)).filter((name) => name.endsWith(".json"))).map(
      async (name) => JSON.parse(await readFile(join(dir, name), "utf8")) as MailRecord,
    ),
  )
}

/** Removes every message of the outbox. */
export async function clearSentMail(options?: SentMailOptions): Promise<void> {
  const dir = await outboxDir(options)
  await Promise.all(
    (await names(dir))
      .filter((name) => /\.(?:eml|json)$/.test(name))
      .map((name) => rm(join(dir, name), { force: true })),
  )
}
