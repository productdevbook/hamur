import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { listOutbox, readOutbox } from "./outbox.ts"

let root: string
let dir: string

const record = (subject: string) =>
  JSON.stringify({
    id: "1",
    date: "2026-12-03T10:00:00.000Z",
    from: "a@x.dev",
    to: ["b@x.dev"],
    cc: [],
    bcc: [],
    subject,
    html: "<p>x</p>",
    text: "",
    headers: {},
    attachments: [],
  })

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-mail-outbox-"))
  dir = join(root, "outbox")
  await mkdir(dir)
  await writeFile(join(dir, "2026-12-03T10-00-00.000Z-a.json"), record("First"))
  await writeFile(join(dir, "2026-12-03T10-00-00.000Z-a.eml"), "Subject: First\r\n")
  await writeFile(join(dir, "2026-12-03T11-00-00.000Z-b.json"), record("Second"))
  await writeFile(join(dir, "2026-12-03T11-00-00.000Z-b.eml"), "Subject: Second\r\n")
  await writeFile(join(root, "secret.json"), record("Outside"))
  await writeFile(join(root, "secret.eml"), "outside")
})

afterEach(() => rm(root, { recursive: true, force: true }))

describe("listOutbox", () => {
  test("lists newest first", async () => {
    expect((await listOutbox(dir)).map((message) => message.subject)).toEqual(["Second", "First"])
  })
  test.skipIf(process.platform === "win32")(
    "lists a message an older outbox named with the ISO time's colons by its time among the rest (skipped on Windows: a file name cannot hold a colon)",
    async () => {
      await writeFile(join(dir, "2026-12-03T10:15:00.000Z-c.json"), record("Old"))
      await writeFile(join(dir, "2026-12-03T10:15:00.000Z-c.eml"), "Subject: Old\r\n")
      await writeFile(join(dir, "2026-12-03T10-45-00.000Z-d.json"), record("New"))
      await writeFile(join(dir, "2026-12-03T10-45-00.000Z-d.eml"), "Subject: New\r\n")
      expect((await listOutbox(dir)).map((message) => message.subject)).toEqual(["Second", "New", "Old", "First"])
    },
  )
  test("a missing directory is an empty outbox", async () => {
    expect(await listOutbox(join(root, "none"))).toEqual([])
  })
})

describe("readOutbox", () => {
  test("reads a listed message", async () => {
    const found = await readOutbox(dir, "2026-12-03T10-00-00.000Z-a")
    expect(found?.record.subject).toBe("First")
    expect(found?.eml).toBe("Subject: First\r\n")
  })
  test("never reads a file outside the directory", async () => {
    for (const name of ["../secret", "/etc/passwd", "../outbox/2026-12-03T10-00-00.000Z-a", ""])
      expect(await readOutbox(dir, name)).toBeUndefined()
  })
})
