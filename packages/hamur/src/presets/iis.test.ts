import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { getPreset, runtimeName, selectPreset } from "./index.ts"
import { iisWebConfig, mergeWebConfig, parseXml, xmlAttr } from "./iis-output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
}

const USER = `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <appSettings>
    <add key="Mode" value="a &amp; b" />
  </appSettings>
  <system.webServer>
    <!-- keep me -->
    <handlers>
      <add name="Legacy" path="*.legacy" verb="GET" modules="IsapiModule" />
    </handlers>
    <rewrite>
      <rules>
        <rule name="user-https" stopProcessing="true">
          <match url="(.*)" />
          <action type="Redirect" url="https://{HTTP_HOST}/{R:1}" />
        </rule>
      </rules>
    </rewrite>
    <httpProtocol>
      <customHeaders>
        <add name="X-Powered" value="user" />
      </customHeaders>
    </httpProtocol>
  </system.webServer>
</configuration>
`

const tagsOf = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<${name}\\b[^>]*>`, "g"))].map((match) => match[0])
const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
const ruleNames = (xml: string) => tagsOf(xml, "rule").map((tag) => attr(tag, "name"))

describe("presets", () => {
  test("both are node builds that serve their own files, chosen by name only", () => {
    for (const name of ["iis-node", "iis-handler"]) {
      const preset = getPreset(name)
      expect({ target: preset.serverTarget, serveStatic: preset.serveStatic, runtime: runtimeName(name) }).toEqual({
        target: "node",
        serveStatic: true,
        runtime: "node",
      })
    }
    expect(selectPreset({ IISNODE_VERSION: "0.2.26" })).toBe("bun")
  })
})

describe("web.config", () => {
  test("iis-node: the iisnode handler on the shim and the two rewrite rules", () => {
    const xml = iisWebConfig("iis-node")
    parseXml(xml)
    const [handler] = tagsOf(xml, "add").filter((tag) => attr(tag, "modules") === "iisnode")
    expect({ path: attr(handler!, "path"), verb: attr(handler!, "verb") }).toEqual({
      path: "server/index.cjs",
      verb: "*",
    })
    expect(ruleNames(xml)).toEqual(["hamur-public", "hamur-server"])
    expect(xml).toContain('<action type="Rewrite" url="public/{R:1}" />')
    expect(xml).toContain('<add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />')
    expect(xml).toContain('<action type="Rewrite" url="server/index.cjs" />')
    expect(xml).not.toContain("httpPlatform")
  })

  test("iis-handler: HttpPlatformHandler runs node server\\index.mjs with PORT from HTTP_PLATFORM_PORT", () => {
    const xml = iisWebConfig("iis-handler")
    parseXml(xml)
    const [handler] = tagsOf(xml, "add").filter((tag) => attr(tag, "modules") === "httpPlatformHandler")
    expect(attr(handler!, "path")).toBe("*")
    const [platform] = tagsOf(xml, "httpPlatform")
    expect({ processPath: attr(platform!, "processPath"), arguments: attr(platform!, "arguments") }).toEqual({
      processPath: "node",
      arguments: "server\\index.mjs",
    })
    const [variable] = tagsOf(xml, "environmentVariable")
    expect({ name: attr(variable!, "name"), value: attr(variable!, "value") }).toEqual({
      name: "PORT",
      value: "%HTTP_PLATFORM_PORT%",
    })
  })

  test("attribute values are escaped", () => {
    expect(xmlAttr(`a&b<c>"d"`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;")
  })
})

describe("merge with the app's web.config", () => {
  test("iis-node: every user element stays, our handler and rules come after the user's", () => {
    const { text, warnings } = mergeWebConfig(USER, "iis-node")
    parseXml(text)
    expect(warnings).toEqual([])
    for (const kept of [
      '<add key="Mode" value="a &amp; b" />',
      "<!-- keep me -->",
      '<add name="Legacy" path="*.legacy" verb="GET" modules="IsapiModule" />',
      '<add name="X-Powered" value="user" />',
      '<action type="Redirect" url="https://{HTTP_HOST}/{R:1}" />',
    ])
      expect(text).toContain(kept)
    expect(ruleNames(text)).toEqual(["user-https", "hamur-public", "hamur-server"])
    expect(tagsOf(text, "rewrite")).toHaveLength(1)
    expect(tagsOf(text, "handlers")).toHaveLength(1)
    expect(tagsOf(text, "system.webServer")).toHaveLength(1)
    expect(text.indexOf('name="Legacy"')).toBeLessThan(text.indexOf('name="hamur-iisnode"'))
    expect(text.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<configuration>')).toBe(true)
  })

  test("iis-handler: httpPlatform is added next to the user's elements", () => {
    const { text } = mergeWebConfig(USER, "iis-handler")
    parseXml(text)
    expect(tagsOf(text, "httpPlatform")).toHaveLength(1)
    expect(text).toContain('<add name="X-Powered" value="user" />')
    expect(tagsOf(text, "add").filter((tag) => attr(tag, "modules") === "httpPlatformHandler")).toHaveLength(1)
    expect(ruleNames(text)).toEqual(["user-https"])
  })

  test("a user httpPlatform is kept and ours is not added", () => {
    const own = `<configuration><system.webServer><httpPlatform processPath="bun" /></system.webServer></configuration>`
    const { text, warnings } = mergeWebConfig(own, "iis-handler")
    expect(tagsOf(text, "httpPlatform")).toEqual([`<httpPlatform processPath="bun" />`])
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain("<httpPlatform>")
  })

  test("self-closed and missing containers are opened or created", () => {
    for (const own of [
      "<configuration />",
      "<configuration><system.webServer /></configuration>",
      "<configuration><system.webServer><handlers /><rewrite /></system.webServer></configuration>",
      "<configuration><system.webServer><rewrite><rules /></rewrite></system.webServer></configuration>",
    ]) {
      const { text } = mergeWebConfig(own, "iis-node")
      parseXml(text)
      expect(ruleNames(text)).toEqual(["hamur-public", "hamur-server"])
      expect(tagsOf(text, "add").filter((tag) => attr(tag, "modules") === "iisnode")).toHaveLength(1)
    }
  })

  test("a '>' inside an attribute or a comment does not confuse the scanner", () => {
    const own = `<configuration><!-- <system.webServer> --><appSettings><add key="a>b" value="1" /></appSettings></configuration>`
    const { text } = mergeWebConfig(own, "iis-node")
    expect(text).toContain('<add key="a>b" value="1" />')
    expect(parseXml(text).children.map((entry) => entry.name)).toEqual(["appSettings", "system.webServer"])
  })

  test("an unusable file fails with the element named", () => {
    expect(() => mergeWebConfig("<configuration><system.webServer></configuration>", "iis-node")).toThrow(
      "web.config is not well-formed XML: </configuration> does not close <system.webServer> at offset 33",
    )
    expect(() => mergeWebConfig("<settings />", "iis-node")).toThrow(
      "HAMUR_E2142 web.config has <settings> as its root element; expected <configuration>",
    )
    expect(() =>
      mergeWebConfig("<configuration><system.webServer /><system.webServer /></configuration>", "iis-node"),
    ).toThrow("HAMUR_E2168 web.config has 2 <system.webServer> elements in <configuration>; merge them into one")
    expect(() => mergeWebConfig("<configuration>", "iis-node")).toThrow(
      "web.config is not well-formed XML: <configuration> is not closed",
    )
  })
})

describe("build", () => {
  const apps: FakeApp[] = []
  afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

  async function built(preset: string, extra: Record<string, string> = {}): Promise<FakeApp> {
    const app = await createApp(
      { ...FILES, ...extra },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}" }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return app
  }

  async function answers(app: FakeApp, entry: string, env: Record<string, string>): Promise<void> {
    const port = freePort()
    const child = track(
      Bun.spawn(["node", join(app.root, entry)], {
        cwd: app.root,
        env: { ...process.env, HOST: "127.0.0.1", ...env, PORT: String(port) },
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
  }

  let node: FakeApp
  let handler: FakeApp

  beforeAll(async () => {
    node = await built("iis-node", { "web.config": USER })
    handler = await built("iis-handler")
  }, 120_000)

  test("iis-node writes the merged web.config, the shim and the node build", async () => {
    const xml = await Bun.file(join(node.root, ".output/web.config")).text()
    expect(xml).toBe(mergeWebConfig(USER, "iis-node").text)
    expect(await Bun.file(join(node.root, ".output/server/index.cjs")).text()).toContain('import("./index.mjs")')
    expect(await Bun.file(join(node.root, ".output/server/index.mjs")).exists()).toBe(true)
    expect(await Bun.file(join(node.root, ".output/public/robots.txt")).exists()).toBe(true)
  })

  test("iis-handler writes web.config without a shim", async () => {
    expect(await Bun.file(join(handler.root, ".output/web.config")).text()).toBe(iisWebConfig("iis-handler"))
    expect(await Bun.file(join(handler.root, ".output/server/index.cjs")).exists()).toBe(false)
  })

  test("the shim starts the server the way iisnode does", () => answers(node, ".output/server/index.cjs", {}), 30_000)

  test(
    "node server/index.mjs listens on PORT as HttpPlatformHandler sets it",
    () => answers(handler, ".output/server/index.mjs", {}),
    30_000,
  )
})
