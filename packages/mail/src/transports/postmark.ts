import { address, base64, origin, post, recipients, secret, type HttpDeps } from "./http.ts"
import type { MailSender, OpenTransport } from "../transport.ts"

export function createPostmark(
  config: { serverToken: unknown; messageStream?: string },
  deps: HttpDeps = {},
): MailSender {
  return {
    async send(mail) {
      const { message } = mail
      const token = secret(config.serverToken, "serverToken")
      const body = {
        From: address(message.from),
        To: message.to.map(address).join(", "),
        ...(message.cc.length ? { Cc: message.cc.map(address).join(", ") } : {}),
        ...(message.bcc.length ? { Bcc: message.bcc.map(address).join(", ") } : {}),
        ...(message.replyTo ? { ReplyTo: address(message.replyTo) } : {}),
        Subject: message.subject,
        HtmlBody: message.html,
        ...(message.text === undefined ? {} : { TextBody: message.text }),
        ...(Object.keys(message.headers).length
          ? { Headers: Object.entries(message.headers).map(([Name, Value]) => ({ Name, Value })) }
          : {}),
        ...(message.attachments.length
          ? {
              Attachments: message.attachments.map((attachment) => ({
                Name: attachment.filename,
                Content: base64(attachment.content),
                ContentType: attachment.contentType,
                ...(attachment.cid === undefined ? {} : { ContentID: `cid:${attachment.cid}` }),
              })),
            }
          : {}),
        ...(message.tags.length ? { Tag: message.tags[0] } : {}),
        ...(config.messageStream === undefined ? {} : { MessageStream: config.messageStream }),
      }
      await post(
        `${origin(deps, "https://api.postmarkapp.com")}/email`,
        {
          headers: {
            "x-postmark-server-token": token,
            accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        },
        [token, ...recipients(mail)],
        deps,
      )
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "postmark") throw new Error(`the postmark transport cannot open a ${config.type} transport`)
  return createPostmark(config)
}

export default open
