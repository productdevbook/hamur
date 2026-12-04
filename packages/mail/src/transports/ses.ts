import { sha256Hex, signV4 } from "hamur/server/internal"
import { base64Text, origin, post, recipients, secret, type HttpDeps } from "./http.ts"
import type { MailSender, OpenTransport } from "../transport.ts"

const encoder = new TextEncoder()

export function createSes(
  config: { region: string; accessKeyId: unknown; secretAccessKey: unknown },
  deps: HttpDeps = {},
): MailSender {
  return {
    async send(mail) {
      const { message } = mail
      const accessKeyId = secret(config.accessKeyId, "accessKeyId")
      const secretAccessKey = secret(config.secretAccessKey, "secretAccessKey")
      const list = (items: Array<{ address: string }>) => items.map((item) => item.address)
      const body = JSON.stringify({
        FromEmailAddress: mail.envelope.from,
        Destination: {
          ToAddresses: list(message.to),
          ...(message.cc.length ? { CcAddresses: list(message.cc) } : {}),
          ...(message.bcc.length ? { BccAddresses: list(message.bcc) } : {}),
        },
        Content: { Raw: { Data: base64Text(mail.raw) } },
        ...(message.tags.length ? { EmailTags: message.tags.map((tag) => ({ Name: tag, Value: tag })) } : {}),
      })
      const url = new URL(`${origin(deps, `https://email.${config.region}.amazonaws.com`)}/v2/email/outbound-emails`)
      const headers = new Headers({ "content-type": "application/json" })
      headers.set(
        "authorization",
        await signV4({
          method: "POST",
          url,
          headers,
          payloadHash: await sha256Hex(encoder.encode(body)),
          region: config.region,
          service: "ses",
          accessKeyId,
          secretAccessKey,
          date: new Date(),
        }),
      )
      await post(url.href, { headers, body }, [accessKeyId, secretAccessKey, ...recipients(mail)], deps)
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "ses") throw new Error(`the ses transport cannot open a ${config.type} transport`)
  return createSes(config)
}

export default open
