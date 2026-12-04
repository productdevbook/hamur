import { base64, origin, post, recipients, secret, type HttpDeps } from "./http.ts"
import type { MailSender, OpenTransport } from "../transport.ts"
import type { ParsedAddress } from "../types.ts"

const person = (parsed: ParsedAddress) => ({
  email: parsed.address,
  ...(parsed.name ? { name: parsed.name } : {}),
})

export function createSendgrid(config: { apiKey: unknown }, deps: HttpDeps = {}): MailSender {
  return {
    async send(mail) {
      const { message } = mail
      const key = secret(config.apiKey, "apiKey")
      const seen = new Set<string>()
      const once = (list: ParsedAddress[]) =>
        list.filter((item) => {
          const lower = item.address.toLowerCase()
          if (seen.has(lower)) return false
          seen.add(lower)
          return true
        })
      const to = once(message.to).map(person)
      const cc = once(message.cc).map(person)
      const bcc = once(message.bcc).map(person)
      const body = {
        personalizations: [{ to, ...(cc.length ? { cc } : {}), ...(bcc.length ? { bcc } : {}) }],
        from: person(message.from),
        ...(message.replyTo ? { reply_to: person(message.replyTo) } : {}),
        subject: message.subject,
        content: [
          ...(message.text ? [{ type: "text/plain", value: message.text }] : []),
          { type: "text/html", value: message.html },
        ],
        ...(Object.keys(message.headers).length ? { headers: message.headers } : {}),
        ...(message.attachments.length
          ? {
              attachments: message.attachments.map((attachment) => ({
                content: base64(attachment.content),
                filename: attachment.filename,
                type: attachment.contentType,
                disposition: attachment.cid === undefined ? "attachment" : "inline",
                ...(attachment.cid === undefined ? {} : { content_id: attachment.cid }),
              })),
            }
          : {}),
        ...(message.tags.length ? { categories: message.tags } : {}),
      }
      await post(
        `${origin(deps, "https://api.sendgrid.com")}/v3/mail/send`,
        { headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) },
        [key, ...recipients(mail)],
        deps,
      )
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "sendgrid") throw new Error(`the sendgrid transport cannot open a ${config.type} transport`)
  return createSendgrid(config)
}

export default open
