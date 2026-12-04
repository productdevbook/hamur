import { readSecret } from "hamur/server/internal"
import { createSmtp } from "../smtp/client.ts"
import { signDkim } from "../smtp/dkim.ts"
import { platformConnect } from "../smtp/sockets.ts"
import type { OpenTransport } from "../transport.ts"

const open: OpenTransport = (config, { reuse }) => {
  if (config.type !== "smtp") throw new Error(`the smtp transport cannot open a ${config.type} transport`)
  const { user, password, dkim } = config
  const port = config.port ?? (config.secure === "tls" ? 465 : 587)
  const sender = createSmtp(
    {
      host: config.host.replace(/^\[|\]$/g, ""),
      port,
      secure: config.secure ?? (port === 465 ? "tls" : "starttls"),
      reuse,
      ...(user === undefined
        ? {}
        : {
            credentials: () => ({
              user: readSecret(user, "mail.transport.user"),
              password: readSecret(password, "mail.transport.password"),
            }),
          }),
    },
    platformConnect,
  )
  if (!dkim) return sender
  return {
    async send(mail) {
      const privateKey = readSecret(dkim.privateKey, "mail.dkim.privateKey")
      await sender.send({ ...mail, raw: await signDkim(mail.raw, { ...dkim, privateKey }) })
    },
  }
}

export default open
