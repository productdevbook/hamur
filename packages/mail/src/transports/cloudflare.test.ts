import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { outgoing } from "../../test/outgoing.ts"
import { createCloudflare } from "./cloudflare.ts"

class FakeEmailMessage {
  constructor(
    readonly from: string,
    readonly to: string,
    readonly raw: string,
  ) {}
}

function setup(fail: (message: FakeEmailMessage) => Error | undefined = () => undefined) {
  const sent: FakeEmailMessage[] = []
  const binding = {
    async send(message: FakeEmailMessage) {
      const error = fail(message)
      if (error) throw error
      sent.push(message)
    },
  }
  const sender = createCloudflare(
    { binding: "EMAIL" },
    { env: async () => ({ EMAIL: binding }), emailMessage: async () => FakeEmailMessage },
  )
  return { sent, sender }
}

const many = (to: string[]) => {
  const mail = outgoing("hi")
  mail.envelope.to = to
  return mail
}

test("one EmailMessage per envelope recipient, each with the envelope sender and the raw MIME text", async () => {
  const { sent, sender } = setup()
  const mail = many(["ada@x.dev", "bob@x.dev", "hidden@x.dev"])
  await sender.send(mail)
  expect(sent.map((message) => message.to)).toEqual(["ada@x.dev", "bob@x.dev", "hidden@x.dev"])
  expect(sent.every((message) => message.from === "hello@acme.dev" && message.raw === mail.raw)).toBe(true)
})

test("a missing binding fails and names it", async () => {
  const sender = createCloudflare(
    { binding: "EMAIL" },
    { env: async () => ({}), emailMessage: async () => FakeEmailMessage },
  )
  await expect(sender.send(outgoing("hi"))).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E6714",
        message:
          'The cloudflare mail transport found no send_email binding "EMAIL" in env (mail.transport.binding; declare it in send_email of the wrangler config)',
      },
      {},
    ),
  )
})

test("the first refusal is the binding's text without the addresses it repeats", async () => {
  const { sent, sender } = setup((message) => new Error(`destination address ${message.to} is not verified`))
  const failure = await sender.send(outgoing("hi")).catch((error: Error) => error)
  expect((failure as Error).message).toBe("destination address … is not verified")
  expect(sent).toEqual([])
})

test("a refusal after others were served stops there and says that sending again reaches them twice, with no address", async () => {
  const { sent, sender } = setup((message) => (message.to === "bob@x.dev" ? new Error("bob@x.dev bounced") : undefined))
  const failure = (await sender
    .send(many(["ada@x.dev", "bob@x.dev", "eve@x.dev"]))
    .catch((error: Error) => error)) as Error
  expect(failure.message).toBe(
    "the message reached 1 of 3 recipients before one failed; sending it again delivers it twice to those 1: … bounced",
  )
  expect(failure.message).not.toContain("@")
  expect(sent.map((message) => message.to)).toEqual(["ada@x.dev"])
})
