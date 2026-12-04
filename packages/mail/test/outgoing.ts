import type { OutgoingMail } from "../src/transport.ts"

export function outgoing(body: string, to = "ada@x.dev"): OutgoingMail {
  return {
    id: "1@acme.dev",
    date: new Date(0),
    raw: `Subject: s\r\n\r\n${body}\r\n`,
    envelope: { from: "hello@acme.dev", to: [to] },
    message: {
      from: { address: "hello@acme.dev" },
      to: [{ address: to }],
      cc: [],
      bcc: [],
      subject: "s",
      html: body,
      attachments: [],
      headers: {},
      tags: [],
    },
  }
}
