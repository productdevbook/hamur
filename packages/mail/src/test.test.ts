import { afterEach, expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createOutbox } from "./transports/outbox.ts"
import { clearSentMail, sentMail } from "./test.ts"
import { outgoing } from "../test/outgoing.ts"

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function outbox(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-mail-outbox-"))
  dirs.push(dir)
  return dir
}

test("sentMail reads the outbox JSON oldest first and clearSentMail empties it", async () => {
  const dir = await outbox()
  const send = createOutbox(dir).send
  await send({ ...outgoing("one"), id: "1@acme.dev", date: new Date(1000) })
  await send({ ...outgoing("two", "bob@x.dev"), id: "2@acme.dev", date: new Date(2000) })
  const mails = await sentMail({ dir })
  expect(mails.map((mail) => mail.id)).toEqual(["1@acme.dev", "2@acme.dev"])
  expect(mails[1]).toMatchObject({ to: ["bob@x.dev"], subject: "s", html: "two" })
  await writeFile(join(dir, "keep.txt"), "x")
  await clearSentMail({ dir })
  expect(await sentMail({ dir })).toEqual([])
  expect(await readdir(dir)).toEqual(["keep.txt"])
})

test("a missing outbox is empty", async () => {
  const dir = join(await outbox(), "none")
  expect(await sentMail({ dir })).toEqual([])
  await clearSentMail({ dir })
})

test("sentMail outside a test app throws HAMUR_E6716", async () => {
  const target = process.env.HAMUR_TEST_TARGET
  process.env.HAMUR_TEST_TARGET = "none"
  try {
    await expect(sentMail()).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E6716",
          message:
            "@hamur/mail/test: no outbox to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
        },
        {},
      ),
    )
  } finally {
    if (target === undefined) delete process.env.HAMUR_TEST_TARGET
    else process.env.HAMUR_TEST_TARGET = target
  }
})
