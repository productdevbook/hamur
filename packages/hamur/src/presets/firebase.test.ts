import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { loadConfig } from "../config/load.ts"
import { validateConfig } from "../config/validate.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { getPreset, runtimeName, selectPreset } from "./index.ts"
import { yamlLines } from "./firebase-output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

import hamurPackage from "../../package.json" with { type: "json" }

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
}

describe("firebase-app-hosting", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "firebase-app-hosting", firebase: { appHosting: { cpu: 2, memoryMiB: 1024, maxInstances: 4, minInstances: 0, concurrency: 80 } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
  }, 60_000)

  afterAll(() => app.cleanup())

  test("FIREBASE_APP_HOSTING selects the preset, a node target that serves its own files", () => {
    expect(selectPreset({ FIREBASE_APP_HOSTING: "1" })).toBe("firebase-app-hosting")
    expect(selectPreset({ FIREBASE_APP_HOSTING: "" })).toBe("bun")
    const preset = getPreset("firebase-app-hosting")
    expect({
      target: preset.serverTarget,
      serveStatic: preset.serveStatic,
      runtime: runtimeName("firebase-app-hosting"),
    }).toEqual({ target: "node", serveStatic: true, runtime: "node" })
  })

  test("bundle.yaml holds exactly the lines of the output bundle specification", async () => {
    const text = await Bun.file(join(app.root, ".apphosting/bundle.yaml")).text()
    expect(text.split("\n")).toEqual([
      "version: v1",
      "runConfig:",
      "  runCommand: node .output/server/index.mjs",
      "  cpu: 2",
      "  memoryMiB: 1024",
      "  maxInstances: 4",
      "  minInstances: 0",
      "  concurrency: 80",
      "outputFiles:",
      "  serverApp:",
      "    include:",
      "      - .output",
      "metadata:",
      "  framework: hamur",
      `  frameworkVersion: ${hamurPackage.version}`,
      "  adapterPackageName: hamur",
      `  adapterVersion: ${hamurPackage.version}`,
      "",
    ])
  })

  test("the output is the node build: the server entry and the public files", async () => {
    expect(await Bun.file(join(app.root, ".output/server/index.mjs")).exists()).toBe(true)
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).exists()).toBe(true)
  })

  test("the node entry answers a page and a public file", async () => {
    const port = freePort()
    const child = track(
      Bun.spawn(["node", join(app.root, ".output/server/index.mjs")], {
        cwd: app.root,
        env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    try {
      let page: Response | undefined
      for (let attempt = 0; attempt < 100 && !page; attempt++)
        page = await fetch(`http://127.0.0.1:${port}/`).catch(async () => (await Bun.sleep(100), undefined))
      expect(page?.status).toBe(200)
      expect(await page!.text()).toContain("<h1>home</h1>")
      expect(await (await fetch(`http://127.0.0.1:${port}/robots.txt`)).text()).toBe("User-agent: *\n")
    } finally {
      child.kill()
      await child.exited
    }
  }, 30_000)

  test("without firebase.appHosting the run config is the command alone", async () => {
    const created = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "firebase-app-hosting" }));`,
    )
    try {
      await build(await createContext({ rootDir: created.root }))
      expect((await Bun.file(join(created.root, ".apphosting/bundle.yaml")).text()).split("\n").slice(0, 4)).toEqual([
        "version: v1",
        "runConfig:",
        "  runCommand: node .output/server/index.mjs",
        "outputFiles:",
      ])
    } finally {
      await created.cleanup()
    }
  }, 60_000)
})

describe("yamlLines", () => {
  test("strings YAML would read as another type are quoted, nested data is indented", () => {
    expect(
      yamlLines({
        a: "true",
        b: "1",
        c: "x y",
        d: "a: b",
        e: 5,
        f: false,
        g: { h: ["x", { i: 1, j: "two" }] },
        k: [],
        l: "0.1.0",
      }),
    ).toEqual([
      'a: "true"',
      'b: "1"',
      "c: x y",
      'd: "a: b"',
      "e: 5",
      "f: false",
      "g:",
      "  h:",
      "    - x",
      "    - i: 1",
      "      j: two",
      "k: []",
      "l: 0.1.0",
    ])
  })
})

describe("firebase config", () => {
  test("firebase.appHosting must be an object without runCommand", () => {
    expect(validateConfig({ firebase: { appHosting: { cpu: 1 } } } as never)).toEqual([])
    expect(validateConfig({ firebase: "x" } as never)).toEqual(['firebase must be an object (got "x")'])
    expect(validateConfig({ firebase: { other: {} } } as never)).toEqual(["firebase.other is not an option"])
    expect(validateConfig({ firebase: { appHosting: 3 } } as never)).toEqual([
      "firebase.appHosting must be an object (got 3)",
    ])
    expect(validateConfig({ firebase: { appHosting: { runCommand: "x" } } } as never)).toEqual([
      "firebase.appHosting.runCommand is not an option: the build writes it",
    ])
  })
})

describe("cloud-run", () => {
  test("K_SERVICE selects the alias name, which getPreset resolves to the node preset", () => {
    expect(selectPreset({ K_SERVICE: "svc" })).toBe("cloud-run")
    expect(selectPreset({ K_SERVICE: "" })).toBe("bun")
    expect(selectPreset({ FIREBASE_APP_HOSTING: "1", K_SERVICE: "svc" })).toBe("firebase-app-hosting")
    const preset = getPreset("cloud-run")
    const node = getPreset("node")
    expect({
      name: preset.name,
      alias: preset.alias,
      entry: preset.entry,
      serveStatic: preset.serveStatic,
      serverTarget: preset.serverTarget,
    }).toEqual({ name: "node", alias: "cloud-run", entry: node.entry, serveStatic: true, serverTarget: "node" })
    expect(runtimeName("cloud-run")).toBe("node")
  })

  test("the config accepts the alias and the build is node's with the container hint logged", async () => {
    const created = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloud-run" }));`,
    )
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      expect((await loadConfig({ rootDir: created.root })).preset).toBe("cloud-run")
      await build(await createContext({ rootDir: created.root }))
    } finally {
      remove()
    }
    try {
      const messages = records.map((record) => String(record.msg))
      expect(messages).toContain("Building for node, host cloud-run")
      expect(messages.some((message) => message.includes("hamur build --docker"))).toBe(true)
      expect(await Bun.file(join(created.root, ".output/server/index.mjs")).exists()).toBe(true)
      expect(await Bun.file(join(created.root, ".output/public/robots.txt")).exists()).toBe(true)
      expect(await Bun.file(join(created.root, ".apphosting/bundle.yaml")).exists()).toBe(false)
    } finally {
      await created.cleanup()
    }
  }, 60_000)
})
