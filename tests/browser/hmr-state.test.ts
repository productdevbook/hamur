import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readFileSync, realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { compileSvelte } from "../../packages/adapter-svelte/src/plugin.ts"
import {
  browserDescribe,
  browserTest,
  devPlayground,
  editFile,
  editFileAtomically,
  openPage,
  SERVER_TIMEOUT,
  TEST_TIMEOUT,
  type Page,
} from "./runner.ts"

const GROWTH = 6_000

const PAGE = "app/pages/index.tsx"

const LIBRARIES = {
  preact: {
    withoutRuntime: (root: string) =>
      withoutHmrRuntime(root, "preact", [
        [
          "src/plugin.ts",
          /if \(ctx\.hmr && id !== undefined\)\s*source = refreshTransform\([^\n]*\s*else if \(ctx\.hmr && layerRoute[\s\S]*?refreshTransform\([^\n]*/,
          "",
        ],
      ]),
    heading: "Hamur Preact",
    state: "const [count, setCount] = useState(0)",
    extraState: "const [extra] = useState(1)",
    hookImport: `import { useLabel } from "../use-label.ts";`,
    hookUse: ["const route = useRoute()", "const label = useLabel()"],
    hookRender: "<p>{label}</p>",
    hook: (text: string) =>
      `import { useState } from "preact/hooks";\n\nexport function useLabel() {\n  const [label] = useState("${text}");\n  return label;\n}\n`,
  },
  solid: {
    withoutRuntime: (root: string) =>
      withoutHmrRuntime(root, "solid", [
        ["src/plugin.ts", /const hot = hmr && target === "client"/, "const hot = false"],
        ["src/adapter.ts", /\[solidShim\(ctx\)\]/, "[]"],
      ]),
    heading: "Hamur Solid",
    state: "const [count, setCount] = createSignal<number>(0)",
    extraState: "const [extra] = createSignal(1)",
    hookImport: `import { useLabel } from "../use-label.ts";`,
    hookUse: ["const route = useRoute()", "const label = useLabel()"],
    hookRender: "<p>{label()}</p>",
    hook: (text: string) =>
      `import { createSignal } from "solid-js";\n\nexport function useLabel() {\n  const [label] = createSignal("${text}");\n  return label;\n}\n`,
  },
} as const

async function countTo(page: Page, target: number): Promise<void> {
  for (let n = 0; n < target; n++) {
    await page.click(`Count ${n}`)
    await page.waitForText(`Count ${n + 1}`)
  }
}

browserDescribe("state-preserving HMR", () => {
  for (const [library, spec] of Object.entries(LIBRARIES)) {
    describe(`apps/playground/${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof devPlayground>>
      beforeAll(async () => void (server = await devPlayground(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-playground`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        `/ hydrates without a mismatch and the HMR runtime adds at most ${GROWTH} gzip bytes to its dev client`,
        target,
        async (page) => {
          await page.goto("/")
          await expectRuntimeCost(page, library, spec.withoutRuntime)
          expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
        SERVER_TIMEOUT + TEST_TIMEOUT,
      )

      browserTest(
        "Count 3 survives an <h1> edit without a reload; a second state hook resets it",
        target,
        async (page) => {
          await page.goto("/")
          await countTo(page, 3)
          await page.evaluate("window.__hamurMarker = 1")

          await editFile(server.root, PAGE, (source) =>
            source.replace(`<h1>${spec.heading}</h1>`, `<h1>${spec.heading} edited</h1>`),
          )
          await page.waitFor(
            () => page.heading(),
            (heading) => heading === `${spec.heading} edited`,
            "the edited <h1>",
          )
          expect((await page.text()).split("\n")).toContain("Count 3")
          expect(await page.evaluate("window.__hamurMarker")).toBe(1)
          expect(page.documents).toHaveLength(1)

          await editFile(server.root, PAGE, (source) =>
            source.replace(spec.state, `${spec.state}\n  ${spec.extraState}`),
          )
          await page.waitForLines(["Count 0"], ["Count 3"])
          expect(await page.evaluate("window.__hamurMarker")).toBe(1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "an edit to a hook file the page imports shows the new code without a reload",
        target,
        async (page) => {
          await Bun.write(join(server.root, "app/use-label.ts"), spec.hook("Label one"))
          await editFileAtomically(server.root, PAGE, (source) =>
            `${spec.hookImport}\n${source}`
              .replace(spec.hookUse[0], `${spec.hookUse[0]}\n  ${spec.hookUse[1]}`)
              .replace("</h1>", `</h1>\n      ${spec.hookRender}`),
          )
          await page.goto("/")
          await page.waitForText("Label one")
          await countTo(page, 2)
          await page.evaluate("window.__hamurMarker = 1")

          await Bun.write(join(server.root, "app/use-label.ts"), spec.hook("Label two"))
          await page.waitForLines(["Label two"], ["Label one"])
          expect(await page.evaluate("window.__hamurMarker")).toBe(1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a render error thrown by the edited page reloads the document", target, async (page) => {
        const original = await Bun.file(join(server.root, PAGE)).text()
        await page.goto("/")
        await editFile(server.root, PAGE, (source) =>
          source.replace(spec.state, `${spec.state}\n  if (globalThis.document) throw new Error("hot boom");`),
        )
        await page.waitFor(
          async () => page.documents.length,
          (count) => count > 1,
          "a reload after the render error",
        )
        await Bun.write(join(server.root, PAGE), original)
      })

      browserTest(
        "a render error thrown by a child component of the edited page reloads the document",
        target,
        async (page) => {
          const original = await Bun.file(join(server.root, PAGE)).text()
          await page.goto("/")
          await page.waitForText("Count 0")
          await editFile(
            server.root,
            PAGE,
            (source) =>
              `${source.replace("</h1>", "</h1>\n      <Boom />")}\nfunction Boom() {\n  if (globalThis.document) throw new Error("child boom");\n  return null;\n}\n`,
          )
          await page.waitFor(
            async () => page.documents.length,
            (count) => count > 1,
            "a reload after the child's render error",
          )
          await Bun.write(join(server.root, PAGE), original)
        },
      )
    })
  }
})

async function countButton(page: Page, label: string, target: number): Promise<void> {
  for (let n = 0; n < target; n++) {
    await page.click(`${label} ${n}`)
    await page.waitForText(`${label} ${n + 1}`)
  }
}

const ADAPTERS = join(import.meta.dir, "../../packages")

type Patch = [file: string, from: RegExp, to: string]

/** Swaps the root's `@hamur/adapter-<library>` link for a copy of the adapter with `patches` applied; a pattern that stops matching throws. */
async function withoutHmrRuntime(root: string, library: string, patches: Patch[]): Promise<void> {
  const copy = join(root, `node_modules/@hamur/adapter-${library}`)
  await rm(copy, { force: true })
  await cp(join(ADAPTERS, `adapter-${library}`), copy, {
    recursive: true,
    filter: (path) => !/(^|[\\/])node_modules$|\.test\.ts$/.test(path),
  })
  for (const [file, from, to] of patches) {
    const path = join(copy, file)
    const source = await Bun.file(path).text()
    const next = source.replace(from, to)
    if (next === source)
      throw new Error(`${library}: ${file} no longer matches the pattern that removes the HMR runtime`)
    await Bun.write(path, next)
  }
}

/** Swaps the root's `@hamur/adapter-svelte` link for a copy without the dev code: `hotTransform` never runs and `Nest.svelte` skips the stable-identity lookup. */
const withoutSvelteHmrRuntime = (root: string) =>
  withoutHmrRuntime(root, "svelte", [
    ["src/plugin.ts", /const appModule = hmr && target === "client" \? [^\n]*/, "const appModule = () => undefined"],
    [
      "src/Nest.svelte",
      /\(\(import\.meta\.hot[\s\S]*?: undefined\) \?\? entry\?\.component\) as SvelteComponent<any>/,
      "entry?.component as SvelteComponent<any>",
    ],
  ])

/** Sum of the `/_bun/client/*.js` bytes the page loaded. */
async function clientBytes(page: Page): Promise<{ raw: number; gzip: number }> {
  let raw = 0
  let gzip = 0
  for (const url of new Set(page.clientScripts)) {
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
    raw += bytes.length
    gzip += Bun.gzipSync(bytes).length
  }
  return { raw, gzip }
}

/**
 * Starts `hamur dev` of `apps/playground/<library>` a second time with the HMR runtime switched off by `prepare` and checks that
 * the runtime adds more than 0 and at most `GROWTH` gzip bytes to what `page` (on the normal server) loaded.
 */
async function expectRuntimeCost(
  _page: Page,
  library: string,
  prepare: (root: string) => Promise<void>,
): Promise<void> {
  const measure = async (prepareCopy: (root: string) => Promise<void>) => {
    const server = await devPlayground(library, prepareCopy)
    try {
      const copyPage = await openPage(server.origin)
      try {
        await copyPage.goto("/")
        return await clientBytes(copyPage)
      } finally {
        await copyPage.close()
      }
    } finally {
      await server.stop()
    }
  }
  const withRuntime = await measure((root) => withoutHmrRuntime(root, library, []))
  const without = await measure(prepare)
  console.log(
    `[size] ${library}: raw ${without.raw} -> ${withRuntime.raw} (+${withRuntime.raw - without.raw}), gzip ${without.gzip} -> ${withRuntime.gzip} (+${withRuntime.gzip - without.gzip})`,
  )
  expect(withRuntime.gzip - without.gzip).toBeGreaterThan(0)
  expect(withRuntime.gzip - without.gzip).toBeLessThanOrEqual(GROWTH)
}

const SVELTE_PAGE = "app/pages/index.svelte"
const SVELTE_COUNTS = ["App root count", "Layout count", "Count"]

async function expectCounts(page: Page, values: number[]): Promise<void> {
  expect((await page.text()).split("\n")).toEqual(
    expect.arrayContaining(SVELTE_COUNTS.map((label, index) => `${label} ${values[index]}`)),
  )
}

browserDescribe("state-preserving HMR · svelte", () => {
  describe("apps/playground/svelte · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("svelte")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "svelte-playground", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      `/ hydrates without a mismatch and the HMR runtime adds at most ${GROWTH} gzip bytes to its dev client`,
      target,
      async (page) => {
        await page.goto("/")
        await expectRuntimeCost(page, "svelte", withoutSvelteHmrRuntime)
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT + TEST_TIMEOUT,
    )

    browserTest(
      "count 3 survives a page edit, an app.svelte edit and the next navigation; a second $state resets the page",
      target,
      async (page) => {
        await page.goto("/")
        for (const label of SVELTE_COUNTS) await countButton(page, label, 3)
        await page.evaluate("window.__hamurMarker = 1")

        await editFile(server.root, SVELTE_PAGE, (source) =>
          source.replace("<h1>Hamur Svelte</h1>", "<h1>Hamur Svelte edited</h1>"),
        )
        await page.waitFor(
          () => page.heading(),
          (heading) => heading === "Hamur Svelte edited",
          "the edited <h1>",
        )
        await expectCounts(page, [3, 3, 3])

        await editFile(server.root, "app/app.svelte", (source) =>
          source.replace("<nav>", "<p>App root edited</p>\n  <nav>"),
        )
        await page.waitForText("App root edited")
        await expectCounts(page, [3, 3, 3])

        await page.click("About")
        await page.waitForPage("About", "/about")
        expect((await page.text()).split("\n")).toEqual(
          expect.arrayContaining(["App root count 3", "Layout count 3", "App root edited"]),
        )

        await page.click("Home")
        await page.waitForPage("Hamur Svelte edited", "/")
        await countButton(page, "Count", 3)
        await editFile(server.root, SVELTE_PAGE, (source) =>
          source.replace("let count = $state<number>(0)", "let count = $state<number>(0)\n  let extra = $state(1)"),
        )
        await page.waitForLines(["Count 0"], ["Count 3"])
        await expectCounts(page, [3, 3, 0])
        expect(await page.evaluate("window.__hamurMarker")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "the app root and the layout keep their state across the first navigation after an edit of each",
      target,
      async (page) => {
        await page.goto("/")
        await page.evaluate("window.__hamurMarker = 1")
        await editFile(server.root, "app/app.svelte", (source) => source.replace("<nav>", "<p>App edited</p>\n  <nav>"))
        await page.waitForText("App edited")
        await editFile(server.root, "app/layouts/default.svelte", (source) =>
          source.replace("<header>", "<header>\n    <p>Layout edited</p>"),
        )
        await page.waitForText("Layout edited")
        await countButton(page, "App root count", 3)
        await countButton(page, "Layout count", 3)

        await page.click("About")
        await page.waitForPage("About", "/about")
        expect((await page.text()).split("\n")).toEqual(
          expect.arrayContaining(["App root count 3", "Layout count 3", "App edited", "Layout edited"]),
        )
        await page.click("Home")
        await page.waitFor(
          () => page.path(),
          (path) => path === "/",
          "the path /",
        )
        await page.waitForText("Count 0")
        expect((await page.text()).split("\n")).toEqual(expect.arrayContaining(["App root count 3", "Layout count 3"]))
        expect(await page.evaluate("window.__hamurMarker")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("an edit to a .ts file the page imports shows the new code without a reload", target, async (page) => {
      await Bun.write(join(server.root, "app/label.ts"), `export const label = "Label one";\n`)
      await editFile(server.root, SVELTE_PAGE, (source) =>
        source
          .replace(`<script lang="ts">`, `<script lang="ts">\n  import { label } from "../label.ts";`)
          .replace("<p>Route:", "<p>{label}</p>\n  <p>Route:"),
      )
      await page.goto("/")
      await page.waitForText("Label one")
      await countButton(page, "App root count", 3)
      await countButton(page, "Count", 2)
      await page.evaluate("window.__hamurMarker = 1")

      await Bun.write(join(server.root, "app/label.ts"), `export const label = "Label two";\n`)
      await page.waitForLines(["Label two"], ["Label one"])
      expect((await page.text()).split("\n")).toContain("App root count 3")
      expect(await page.evaluate("window.__hamurMarker")).toBe(1)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("a render error thrown by the edited page reloads the document", target, async (page) => {
      const original = await Bun.file(join(server.root, SVELTE_PAGE)).text()
      await page.goto("/")
      await page.waitForText("Count 0")
      await editFile(server.root, SVELTE_PAGE, (source) =>
        source.replace(
          "let count = $state<number>(0)",
          `let count = $state<number>(0)\n  if (globalThis.document) throw new Error("hot boom")`,
        ),
      )
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > 1,
        "a reload after the render error",
      )
      await Bun.write(join(server.root, SVELTE_PAGE), original)
    })
  })
})

const SVELTE = realpathSync(join(import.meta.dir, "../../packages/adapter-svelte/node_modules/svelte"))
const changed = (behaviour: string) => `Svelte HMR output changed: ${behaviour}; state handover falls back`
const canaryComponent = (version: number) => `<script>
  import { onDestroy } from "svelte";
  let { id } = $props();
  globalThis.__canaryLog.push(\`init v${version} \${id}\`);
  onDestroy(() => globalThis.__canaryLog.push(\`destroy v${version} \${id}\`));
</script>
<p>v${version} {id}</p>
`
const CANARY_HOT = `globalThis.__canaryLog = [];
globalThis.__canaryAccept = {};
globalThis.__canaryHot = (name) => ({ data: {}, accept: (callback) => void (globalThis.__canaryAccept[name] = callback) });
`
const CANARY_ENTRY = `import "./hot.js";
import { flushSync, mount, unmount } from "svelte";
import V1 from "./v1.svelte";
import V2 from "./v2.svelte";
import V3 from "./v3.svelte";
const log = globalThis.__canaryLog;
const accept = globalThis.__canaryAccept;
const target = (id) => document.body.appendChild(Object.assign(document.createElement("div"), { id }));
const result = {};
mount(V1, { target: target("a"), props: { id: "a" } });
flushSync();
log.length = 0;
accept.v1({ default: V2 });
flushSync();
result.swap = log.splice(0);
accept.v2({ default: V3 });
flushSync();
result.swapAgain = log.splice(0);
result.a = document.getElementById("a").textContent;
const b = mount(V1, { target: target("b"), props: { id: "b" } });
flushSync();
result.b = document.getElementById("b").textContent;
log.length = 0;
unmount(b);
result.unmount = log.splice(0);
globalThis.__canaryResult = result;
`

/**
 * The behaviours of Svelte's `hmr: true` output the svelte hot runtime relies on, checked in Chrome
 * against the installed compiler's output. `import.meta.hot` is stood in for by an object whose `accept` callbacks the
 * page calls the way Bun does: the replaced version's callback gets the new module.
 */
browserDescribe("Svelte HMR output canaries", () => {
  describe(`svelte ${JSON.parse(readFileSync(join(SVELTE, "package.json"), "utf8")).version}`, () => {
    let dir: string | undefined
    let server: ReturnType<typeof Bun.serve> | undefined
    beforeAll(async () => {
      dir = await mkdtemp(join(tmpdir(), "hamur-svelte-canary-"))
      await mkdir(join(dir, "node_modules"))
      await symlink(SVELTE, join(dir, "node_modules/svelte"))
      for (const version of [1, 2, 3]) await Bun.write(join(dir, `v${version}.svelte`), canaryComponent(version))
      await Bun.write(join(dir, "hot.js"), CANARY_HOT)
      await Bun.write(join(dir, "entry.js"), CANARY_ENTRY)
      const built = await Bun.build({
        entrypoints: [join(dir, "entry.js")],
        target: "browser",
        conditions: ["development"],
        plugins: [
          {
            name: "canary-svelte",
            setup(build) {
              build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => ({
                contents: compileSvelte(path, await Bun.file(path).text(), "client", true).code.replaceAll(
                  "import.meta.hot",
                  `__canaryHot(${JSON.stringify(basename(path, ".svelte"))})`,
                ),
                loader: "js",
              }))
            },
          },
        ],
      })
      if (!built.success) throw new AggregateError(built.logs, "the canary bundle failed")
      const script = await built.outputs[0]!.text()
      const html = `<!doctype html><html><body><script type="module" src="/entry.js"></script></body></html>`
      server = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        fetch: (request) =>
          new URL(request.url).pathname === "/entry.js"
            ? new Response(script, { headers: { "content-type": "text/javascript" } })
            : new Response(html, { headers: { "content-type": "text/html" } }),
      })
    }, SERVER_TIMEOUT)
    afterAll(async () => {
      server?.stop(true)
      if (dir) await rm(dir, { recursive: true, force: true })
    })
    const target = { label: "svelte-canary", origin: () => `http://127.0.0.1:${server!.port}` }
    const run = async (page: Page) => {
      await page.session.send("Page.navigate", { url: `${target.origin()}/` })
      return (await page.waitFor(
        () => page.evaluate<Record<string, unknown> | null>("globalThis.__canaryResult ?? null"),
        Boolean,
        "the canary result",
      ))!
    }

    browserTest(
      "the hmr wrapper destroys the old instance right before it creates the new one",
      target,
      async (page) => {
        const { swap, swapAgain } = await run(page)
        expect(
          swap,
          changed("the hmr wrapper no longer destroys the old instance right before it creates the new one"),
        ).toEqual(["destroy v1 a", "init v2 a"])
        expect(
          swapAgain,
          changed("the hmr wrapper no longer destroys the old instance right before it creates the new one"),
        ).toEqual(["destroy v2 a", "init v3 a"])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("after an update the first version's wrapper renders the newest function", target, async (page) => {
      const { a, b } = await run(page)
      expect(a, changed("a mounted wrapper no longer renders the newest version after update")).toBe("v3 a")
      expect(b, changed("the first version's wrapper no longer renders the newest function after update")).toBe("v3 b")
    })

    browserTest("onDestroy runs as a mounted instance is destroyed", target, async (page) => {
      const { unmount } = await run(page)
      expect(unmount, changed("onDestroy no longer runs as a mounted instance is destroyed")).toEqual(["destroy v3 b"])
    })
  })
})
