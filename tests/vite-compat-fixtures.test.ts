import { expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { devFixture, linkFixtureDeps, outputText } from "./utils/vite-compat.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"

const build = (name: string) => buildFixture(name, { preset: "bun", prepare: (root) => linkFixtureDeps(root, name) })
const page = async (base: string, path = "/") =>
  (await fetch(`${base}${path}`, { headers: { accept: "text/html" } })).text()

test("vite-compat-icons: unplugin-icons/vite turns ~icons/lucide/house into a component in the build", async () => {
  const app = await build("vite-compat-icons")
  try {
    const html = await app.html("/")
    expect(html).toContain("<svg")
    expect(html).toContain('data-icon="house"')
    expect(html).toContain('viewBox="0 0 24 24"')
    expect(await outputText(join(app.root, ".output/public"))).toContain("0 0 24 24")
  } finally {
    await app.close()
  }
}, 120_000)

test("vite-compat-icons: under hamur dev the page renders the icon on the server and ships it to the client", async () => {
  const dev = await devFixture("vite-compat-icons")
  try {
    const html = await dev.until(
      () => page(dev.base),
      (text) => text.includes("<svg"),
      "the page with the icon",
    )
    expect(html).toContain('data-icon="house"')
    await clientBundle(dev.base, "0 0 24 24")
  } finally {
    await dev.stop()
  }
}, 120_000)

const SVGR_REFUSAL = "First argument must be an Error object"

test("vite-compat-svgr: importing vite 8 still throws under Bun, in Error.captureStackTrace while its node chunk is evaluated", async () => {
  const specifier = Bun.resolveSync("vite", join(import.meta.dir, "fixtures/vite-compat-svgr"))
  const thrown = await import(specifier).then(
    () => undefined,
    (error: unknown) => error ?? "rejected",
  )
  if (thrown === undefined)
    throw new Error(
      "Bun now imports vite 8; turn the svgr row of the Vite plugins page to works and enable the todo below",
    )
  expect(String((thrown as Error).message ?? thrown)).toContain(SVGR_REFUSAL)
})

test("vite-compat-svgr: the build fails because importing vite throws under Bun, and the error names the plugin", async () => {
  await expect(build("vite-compat-svgr")).rejects.toThrow(SVGR_REFUSAL)
  await expect(build("vite-compat-svgr")).rejects.toThrow('vite plugin "vite-plugin-svgr"')
}, 120_000)

test("vite-compat-svgr: under hamur dev the server build reports the same failure", async () => {
  const dev = await devFixture("vite-compat-svgr")
  try {
    const output = await dev.until(
      async () => dev.output(),
      (text) => text.includes(SVGR_REFUSAL),
      "the failed server build",
    )
    expect(output).toContain('vite plugin "vite-plugin-svgr"')
  } finally {
    await dev.stop()
  }
}, 120_000)

test.todo(
  'vite-compat-svgr: vite-plugin-svgr turns logo.svg?react into a component in the build and under hamur dev (data-svgr="yes" in the page) once Bun accepts Error.captureStackTrace on such objects',
)

test("vite-compat-unocss: the build stops in configResolved, which reads build.rollupOptions that Hamur's config view does not have", async () => {
  await expect(build("vite-compat-unocss")).rejects.toThrow(/rollupOptions/)
}, 120_000)

test("vite-compat-unocss: under hamur dev configureServer and transformIndexHtml are logged as not run, so no CSS hot update reaches the page", async () => {
  const dev = await devFixture("vite-compat-unocss", 'vite plugin "unocss:global": transformIndexHtml is not run')
  try {
    expect(dev.output()).toContain(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6605",
            message: 'vite plugin "unocss:global": configureServer is not run by @hamur/vite-compat',
          },
          {},
        ),
    )
    expect(dev.output()).toContain(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6605",
            message: 'vite plugin "unocss:global": transformIndexHtml is not run by @hamur/vite-compat',
          },
          {},
        ),
    )
  } finally {
    await dev.stop()
  }
}, 120_000)

test("vite-compat-mdx: @mdx-js/rollup compiles post.mdx into a component in the build", async () => {
  const app = await build("vite-compat-mdx")
  try {
    const html = await app.html("/")
    expect(html).toContain("<h1>Hello from MDX</h1>")
    expect(html).toContain("<strong>bold</strong>")
    expect(await outputText(join(app.root, ".output/public"))).toContain("Hello from MDX")
  } finally {
    await app.close()
  }
}, 120_000)

test("vite-compat-mdx: under hamur dev the page renders the MDX on the server and ships it to the client", async () => {
  const dev = await devFixture("vite-compat-mdx")
  try {
    const html = await dev.until(
      () => page(dev.base),
      (text) => text.includes("Hello from MDX"),
      "the page with the MDX",
    )
    expect(html).toContain("<strong>bold</strong>")
    await clientBundle(dev.base, "Hello from MDX")
  } finally {
    await dev.stop()
  }
}, 120_000)
