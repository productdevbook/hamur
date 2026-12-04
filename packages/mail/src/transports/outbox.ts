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

async function prune(dir: string, keep: number): Promise<void> {
  const names = await readdir(dir)
  const stems = [
    ...new Set(names.filter((name) => /\.(?:eml|json)$/.test(name)).map((name) => name.replace(/\.(?:eml|json)$/, ""))),
  ]
  stems.sort()
  const old = stems.slice(0, Math.max(0, stems.length - keep))
  await Promise.all(
    old.flatMap((stem) =>
      [".eml", ".json"].map((extension) => unlink(join(dir, stem + extension)).catch(() => undefined)),
    ),
  )
}

/** Each message as `<dir>/<ISO time>-<id>.eml` and `.json`, the newest `keep` pairs kept. */
export function createOutbox(dir: string, keep = KEEP): MailSender {
  return {
    async send(mail) {
      await mkdir(dir, { recursive: true })
      const stem = join(dir, `${mail.date.toISOString()}-${mail.id}`)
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
