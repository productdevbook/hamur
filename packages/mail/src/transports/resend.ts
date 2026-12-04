import { address, base64, origin, post, recipients, secret, type HttpDeps } from "./http.ts"
import type { MailSender, OpenTransport } from "../transport.ts"

export function createResend(config: { apiKey: unknown }, deps: HttpDeps = {}): MailSender {
  return {
    async send(mail) {
      const { message } = mail
      const key = secret(config.apiKey, "apiKey")
      const body = {
        from: address(message.from),
        to: message.to.map(address),
        ...(message.cc.length ? { cc: message.cc.map(address) } : {}),
        ...(message.bcc.length ? { bcc: message.bcc.map(address) } : {}),
        ...(message.replyTo ? { reply_to: address(message.replyTo) } : {}),
        subject: message.subject,
        html: message.html,
        ...(message.text === undefined ? {} : { text: message.text }),
        ...(Object.keys(message.headers).length ? { headers: message.headers } : {}),
        ...(message.attachments.length
          ? {
              attachments: message.attachments.map((attachment) => ({
                filename: attachment.filename,
                content: base64(attachment.content),
                content_type: attachment.contentType,
                ...(attachment.cid === undefined ? {} : { content_id: attachment.cid }),
              })),
            }
          : {}),
        ...(message.tags.length ? { tags: message.tags.map((tag) => ({ name: tag, value: tag })) } : {}),
      }
      await post(
        `${origin(deps, "https://api.resend.com")}/emails`,
        { headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) },
        [key, ...recipients(mail)],
        deps,
      )
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "resend") throw new Error(`the resend transport cannot open a ${config.type} transport`)
  return createResend(config)
}

export default open
