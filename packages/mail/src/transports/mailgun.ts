import { base64Text, origin, post, recipients, secret, type HttpDeps } from "./http.ts"
import type { MailSender, OpenTransport } from "../transport.ts"

export function createMailgun(
  config: { apiKey: unknown; domain: string; region?: "us" | "eu" },
  deps: HttpDeps = {},
): MailSender {
  return {
    async send(mail) {
      const key = secret(config.apiKey, "apiKey")
      const form = new FormData()
      for (const to of mail.envelope.to) form.append("to", to)
      form.append("message", new Blob([mail.raw], { type: "message/rfc822" }), "message.mime")
      for (const tag of mail.message.tags) form.append("o:tag", tag)
      const basic = base64Text(`api:${key}`)
      await post(
        `${origin(deps, config.region === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net")}/v3/${encodeURIComponent(config.domain)}/messages.mime`,
        { headers: { authorization: `Basic ${basic}` }, body: form },
        [key, basic, ...recipients(mail)],
        deps,
      )
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "mailgun") throw new Error(`the mailgun transport cannot open a ${config.type} transport`)
  return createMailgun(config)
}

export default open
