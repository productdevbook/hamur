import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { OutgoingMail } from "../transport.ts"
import open, { byTime, createOutbox, fileTime } from "./outbox.ts"

const dirs: string[] = []

afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-mail-"))
  dirs.push(dir)
  return dir
}

function mail(at: number): OutgoingMail {
  return {
    id: `id${at}@acme.dev`,
    date: new Date(Date.UTC(2026, 11, 3, 10, 0, 0, at)),
    raw: `Subject: ${at}\r\n\r\nbody\r\n`,
    envelope: { from: "hello@acme.dev", to: ["ada@x.dev", "boss@x.dev"] },
    message: {
      from: { name: "Acme", address: "hello@acme.dev" },
      to: [{ name: "Ada", address: "ada@x.dev" }],
      cc: [],
      bcc: [{ address: "boss@x.dev" }],
      subject: `Message ${at}`,
      template: "Welcome",
      html: "<p>Hi</p>",
      text: "Hi",
      attachments: [{ filename: "a.txt", content: new Uint8Array(5), contentType: "text/plain" }],
      headers: { "X-Tag": "t" },
      tags: [],
    },
  }
}

test("each message is an .eml and a .json named by its ISO time with - for : and its id", async () => {
  const dir = await tempDir()
  await open({ type: "outbox", dir }, { reuse: false }).send(mail(1))
  const stem = "2026-12-03T10-00-00.001Z-id1@acme.dev"
  expect((await readdir(dir)).sort()).toEqual([`${stem}.eml`, `${stem}.json`])
  expect(await readFile(join(dir, `${stem}.eml`), "utf8")).toBe("Subject: 1\r\n\r\nbody\r\n")
  expect(JSON.parse(await readFile(join(dir, `${stem}.json`), "utf8"))).toEqual({
    id: "id1@acme.dev",
    date: "2026-12-03T10:00:00.001Z",
    from: "Acme <hello@acme.dev>",
    to: ["Ada <ada@x.dev>"],
    cc: [],
    bcc: ["boss@x.dev"],
    subject: "Message 1",
    template: "Welcome",
    html: "<p>Hi</p>",
    text: "Hi",
    headers: { "X-Tag": "t" },
    attachments: [{ filename: "a.txt", contentType: "text/plain", size: 5 }],
  })
})

test("the outbox keeps the newest 200 pairs", async () => {
  const dir = await tempDir()
  const outbox = createOutbox(dir)
  for (let at = 0; at < 203; at++) await outbox.send(mail(at))
  const names = (await readdir(dir)).sort()
  expect(names.length).toBe(400)
  expect(names[0]).toBe("2026-12-03T10-00-00.003Z-id3@acme.dev.eml")
  expect(names.at(-1)).toBe("2026-12-03T10-00-00.202Z-id202@acme.dev.json")
})

test("outbox names sort by their time, written with - or, by an older outbox, with :", () => {
  expect(fileTime(new Date("2026-12-08T19:26:41.010Z"))).toBe("2026-12-08T19-26-41.010Z")
  expect(
    byTime([
      "2026-12-08T19-30-00.000Z-c.json",
      "2026-12-08T19:26:41.010Z-a.json",
      "2026-12-08T19-26-41.011Z-b.json",
      "2026-12-08T20:00:00.000Z-d.json",
    ]),
  ).toEqual([
    "2026-12-08T19:26:41.010Z-a.json",
    "2026-12-08T19-26-41.011Z-b.json",
    "2026-12-08T19-30-00.000Z-c.json",
    "2026-12-08T20:00:00.000Z-d.json",
  ])
})

test.skipIf(process.platform === "win32")(
  "pruning drops the oldest pair by its time, whether an older outbox named it with colons (skipped on Windows: a file name cannot hold a colon)",
  async () => {
    const dir = await tempDir()
    for (const stem of ["2026-12-03T10:00:00.000Z-old@acme.dev", "2026-12-03T10:00:00.500Z-kept@acme.dev"])
      for (const extension of [".eml", ".json"]) await writeFile(join(dir, stem + extension), "")
    const outbox = createOutbox(dir, 2)
    await outbox.send(mail(1))
    expect((await readdir(dir)).sort()).toEqual([
      "2026-12-03T10-00-00.001Z-id1@acme.dev.eml",
      "2026-12-03T10-00-00.001Z-id1@acme.dev.json",
      "2026-12-03T10:00:00.500Z-kept@acme.dev.eml",
      "2026-12-03T10:00:00.500Z-kept@acme.dev.json",
    ])
  },
)
