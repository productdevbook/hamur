import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
let based: Fixture

const ENV = {
  API_SECRET: "ENV_SECRET_VALUE",
  API_BASE: "https://env.example",
  FEATURE: "true",
}

beforeAll(async () => {
  Object.assign(process.env, ENV)
  try {
    fixture = await buildFixture("app-react")
    based = await buildFixture("app-react", { config: { app: { baseURL: "/base/" } } })
  } finally {
    for (const key of Object.keys(ENV)) delete process.env[key]
  }
})

afterAll(() => Promise.all([fixture.close(), based.close()]))

const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

async function bundle(dir: "public" | "server"): Promise<string> {
  const cwd = `${fixture.root}/.output/${dir}`
  const files = await Array.fromAsync(new Bun.Glob("**/*.{js,mjs}").scan({ cwd }))
  return (await Promise.all(files.map((file) => Bun.file(`${cwd}/${file}`).text()))).join("\n")
}

test("app plugins run on the server after the plugins they depend on; .client plugins do not", async () => {
  const state = payload(await fixture.html("/")).state
  expect(state.order).toEqual(["order", "server-only", "Hello SERVER_PLUGIN_MARKER"])
})

test("app:created, page:start and page:finish reach the plugin's hooks around the render", async () => {
  expect(payload(await fixture.html("/")).state.pages).toEqual(["app:created", "start:index", "finish:index"])
})

test(".server plugins stay out of the client bundle and .client plugins out of the server bundle", async () => {
  const client = await bundle("public")
  expect(client).toContain("CLIENT_PLUGIN_MARKER")
  expect(client).not.toContain("SERVER_PLUGIN_MARKER")
  const server = await bundle("server")
  expect(server).toContain("SERVER_PLUGIN_MARKER")
  expect(server).not.toContain("CLIENT_PLUGIN_MARKER")
})

test("middleware sees the state the plugins set on the document", async () => {
  expect((await fixture.fetch("/guarded")).status).toBe(200)
})

test("the SPA shell runs no plugins on the server", async () => {
  const shell = payload(await fixture.html("/spa"))
  expect(shell.serverRendered).toBe(false)
  expect(shell.state).toEqual({})
})

test("the payload carries the public runtime config, its env references read, and no app config", async () => {
  expect(payload(await fixture.html("/")).config).toEqual({
    public: {
      apiBase: "https://env.example",
      feature: true,
      theme: "dark",
      name: "Config name",
      nested: { a: 1, b: 2 },
    },
  })
})

test("the handler of a read sees the private runtime config its env reference read", async () => {
  expect(payload(await fixture.html("/config")).reads).toEqual({
    config: { config: { secretLength: "ENV_SECRET_VALUE".length } },
  })
})

test("useRuntimeConfig(event) in a server route returns the private and public config its env references read", async () => {
  expect(await fixture.json("/api/runtime-config")).toEqual({
    secret: "ENV_SECRET_VALUE",
    apiBase: "https://env.example",
  })
})

test("a secret runtime config key never reaches the HTML, a handler's answer or the client bundle", async () => {
  for (const path of ["/", "/config", "/spa", "/missing"]) {
    const html = await fixture.html(path)
    expect(html).not.toContain("ENV_SECRET_VALUE")
    expect(html).not.toContain("TOP_SECRET_DEFAULT")
    expect(html).not.toContain("apiSecret")
  }
  const config = await fixture.fetch(
    `/_hamur/fn/${new Bun.CryptoHasher("sha256").update("#server#loadConfig").digest("hex").slice(0, 16)}`,
  )
  expect(await config.text()).not.toContain("SECRET")
  const client = await bundle("public")
  expect(client).not.toContain("TOP_SECRET_DEFAULT")
  expect(client).not.toContain("apiSecret")
  expect(client).not.toContain("ENV_SECRET_VALUE")
})

test('useRuntimeConfig() renders the public value env("API_BASE") read and the base URL in the server HTML, and no document holds the private key', async () => {
  const html = await based.html("/base/runtime")
  expect(html).toContain("API base: https://env.example")
  expect(html).toContain("Base URL: /base/")
  expect(payload(html).config.public).toEqual({
    apiBase: "https://env.example",
    feature: true,
    theme: "dark",
    name: "Config name",
    nested: { a: 1, b: 2 },
  })
  expect(await fixture.html("/runtime")).toContain("Base URL: /")
  for (const document of [
    html,
    await based.html("/base/"),
    await based.html("/base/config"),
    await fixture.html("/runtime"),
  ]) {
    expect(document).not.toContain("ENV_SECRET_VALUE")
    expect(document).not.toContain("TOP_SECRET_DEFAULT")
    expect(document).not.toContain("apiSecret")
  }
})
