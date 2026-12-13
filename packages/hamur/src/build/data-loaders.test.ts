import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build as buildOutput } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const JSONL_ERROR = `app/pages/index.ts: HAMUR_E1428 "../rows.jsonl" has no loader; add "jsonl" to build.assetsInclude for its URL, or import it with ?raw or ?url`
const SQLITE_ERROR = `app/pages/index.ts:1:1: HAMUR_E1429 "../my.db" cannot be imported with { type: "sqlite" } in code the client bundle reaches; the "sqlite" loader needs target "bun", so open the database in server code`

async function appWith(files: Record<string, string>) {
  const app = await createApp(files)
  apps.push(app)
  return { app, hamur: await createContext({ rootDir: app.root }) }
}

async function bundles(files: Record<string, string>) {
  const { app, hamur } = await appWith(files)
  await buildOutput(hamur)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  return {
    client: await texts(join(app.root, ".output/public/_hamur"), /\.js$/),
    server: await texts(join(app.root, ".output/server"), /\.mjs$/),
  }
}

test("yaml, toml, json5, jsonc, xml, md and txt imports are inlined in both bundles, and md is rendered to HTML", async () => {
  const { client, server } = await bundles({
    "app/data.yaml": "title: yaml-value\n",
    "app/config.toml": 'name = "toml-value"\n',
    "app/x.json5": "{ name: 'json5-value', }\n",
    "app/x.jsonc": '{ // comment\n "name": "jsonc-value", }\n',
    "app/feed.xml": '<feed version="2"><title>xml-value</title></feed>\n',
    "app/notes.md": "Some **bold** text.\n",
    "app/notes.txt": "txt-value\n",
    "app/pages/index.ts": [
      `import yaml from "../data.yaml";`,
      `import toml from "../config.toml";`,
      `import json5 from "../x.json5";`,
      `import jsonc from "../x.jsonc";`,
      `import xml from "../feed.xml";`,
      `import { html as md } from "../notes.md";`,
      `import txt from "../notes.txt";`,
      `export default () => [yaml.title, toml.name, json5.name, jsonc.name, xml.feed.title, md, txt].join("|");`,
    ].join("\n"),
  })
  for (const bundle of [client, server]) {
    for (const value of [
      "yaml-value",
      "toml-value",
      "json5-value",
      "jsonc-value",
      "xml-value",
      "txt-value",
      "<strong>bold</strong>",
    ])
      expect(bundle).toContain(value)
    expect(bundle).not.toContain("**bold**")
  }
})

test("with { type } picks the loader whatever the extension is", async () => {
  const { client, server } = await bundles({
    "app/notes.md": "Some **bold** text.\n",
    "app/settings.data": 'name = "attribute-value"\n',
    "app/pages/index.ts": [
      `import notes from "../notes.md" with { type: "text" };`,
      `import settings from "../settings.data" with { type: "toml" };`,
      `export default () => [notes, settings.name].join("|");`,
    ].join("\n"),
  })
  for (const bundle of [client, server]) {
    expect(bundle).toContain("**bold**")
    expect(bundle).toContain("attribute-value")
    expect(bundle).not.toContain("<strong>bold</strong>")
  }
})

test("a .jsonl import fails both builds with the has no loader message", async () => {
  const { hamur } = await appWith({
    "app/rows.jsonl": '{"n":1}\n{"n":2}\n',
    "app/pages/index.ts": `import rows from "../rows.jsonl";\nexport default () => String(rows);`,
  })
  await expect(buildClient(hamur)).rejects.toThrow(JSONL_ERROR)
  await expect(buildServer(hamur)).rejects.toThrow(JSONL_ERROR)
})

test("?raw reads a .jsonl file as text in both bundles", async () => {
  const { client, server } = await bundles({
    "app/rows.jsonl": '{"n":111}\n{"n":222}\n',
    "app/pages/index.ts": `import rows from "../rows.jsonl?raw";\nexport default () => rows.trim().split("\\n").map((line) => JSON.parse(line).n).join(",");`,
  })
  for (const bundle of [client, server]) expect(bundle).toContain('{"n":111}')
})

test("a sqlite import fails the client build with file:line:col", async () => {
  const { hamur } = await appWith({
    "app/pages/index.ts": `import db from "../my.db" with { type: "sqlite" };\nexport default () => String(db);`,
    "app/my.db": "SQLite format 3\0",
  })
  await expect(buildClient(hamur)).rejects.toThrow(SQLITE_ERROR)
})
