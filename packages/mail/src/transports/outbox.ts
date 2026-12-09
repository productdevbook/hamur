import { mkdir, readdir, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { shownAddress } from "../address.ts"
import type { MailSender, OpenTransport, OutgoingMail } from "../transport.ts"

/** The newest pairs the outbox keeps. */
export const KEEP = 200

/** What the outbox writes next to each `.eml`, read by the `mail` tab and `sentMail`. */
export function outboxRecord(mail: OutgoingMail): Record<string, unknown> {
  const { message } = mail
  return {
    id: mail.id,
    date: mail.date.toISOString(),
    from: shownAddress(message.from),
    to: message.to.map(shownAddress),
    cc: message.cc.map(shownAddress),
    bcc: message.bcc.map(shownAddress),
    subject: message.subject,
    ...(message.template === undefined ? {} : { template: message.template }),
    html: message.html,
    text: message.text ?? "",
    headers: message.headers,
    attachments: message.attachments.map((attachment) => ({
      filename: attachment.filename,
      contentType: attachment.contentType,
      size: attachment.content.length,
    })),
  }
}

const COLON_TIME = /^(\d{4}-\d{2}-\d{2}T\d{2}):(\d{2}):/

/** A time as an outbox file name writes it: the ISO form with `-` for `:`, which Windows does not allow in a name. */
export const fileTime = (date: Date): string => date.toISOString().replaceAll(":", "-")

/** Outbox file names oldest first by the time each starts with, written by `fileTime` or, in an older outbox, with colons. */
export function byTime(names: readonly string[]): string[] {
  const key = (name: string) => name.replace(COLON_TIME, "$1-$2-")
  return names.toSorted((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
}

async function prune(dir: string, keep: number): Promise<void> {
  const names = await readdir(dir)
  const stems = byTime([
    ...new Set(names.filter((name) => /\.(?:eml|json)$/.test(name)).map((name) => name.replace(/\.(?:eml|json)$/, ""))),
  ])
  const old = stems.slice(0, Math.max(0, stems.length - keep))
  await Promise.all(
    old.flatMap((stem) =>
      [".eml", ".json"].map((extension) => unlink(join(dir, stem + extension)).catch(() => undefined)),
    ),
  )
}

/** Each message as `<dir>/<fileTime>-<id>.eml` and `.json`, the newest `keep` pairs kept. */
export function createOutbox(dir: string, keep = KEEP): MailSender {
  return {
    async send(mail) {
      await mkdir(dir, { recursive: true })
      const stem = join(dir, `${fileTime(mail.date)}-${mail.id}`)
      await writeFile(`${stem}.eml`, mail.raw)
      await writeFile(`${stem}.json`, `${JSON.stringify(outboxRecord(mail), null, 2)}\n`)
      await prune(dir, keep)
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "outbox") throw new Error(`the outbox transport cannot open a ${config.type} transport`)
  return createOutbox(config.dir)
}

export default open
