import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Manifest } from "../../packages/hamur/src/build/context.ts"
import { diagnostic } from "../../packages/hamur/src/shared/diagnostics/index.ts"
import { buildFixture, type Fixture } from "../utils/app.ts"
import { link } from "../utils/links.ts"

const FIXTURE = "islands-react-hosts"

/** The markup the libraries add for their own hydration (comments, Solid's `_hk`) is not what the fixture compares. */
const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=[^\s>]+/g, "")

const scriptURLs = (html: string) =>
  [...html.matchAll(/<script type="module" src="([^"]+)"|<link rel="modulepreload" href="([^"]+)"/g)].map(
    (match) => match[1] ?? match[2]!,
  )
const importMap = (html: string) =>
  (
    JSON.parse(/<script type="importmap"[^>]*>([^<]*)<\/script>/.exec(html)?.[1] ?? '{"imports":{}}') as {
      imports: Record<string, string>
    }
  ).imports

/** Each island chunk's specifier and the URL of its file, from the build's manifest: the import map names none of them. */
async function islandChunkURLs(app: Fixture): Promise<Record<string, string>> {
  const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as Manifest
  return Object.fromEntries(
    Object.entries(manifest.islands?.chunks ?? {}).map(([key, chunk]) => [`#hamur-chunk/${key}`, chunk.js[0]!]),
  )
}

/** Every JS file the document's scripts and preloads reach through static imports, as text. */
async function staticGraph(app: Fixture, html: string, from = scriptURLs(html)): Promise<string[]> {
  const map = importMap(html)
  const seen = new Set<string>()
  const queue = [...from]
  const codes: string[] = []
  while (queue.length) {
    const url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    const code = await readFile(join(app.root, ".output/public", url), "utf8")
    codes.push(code)
    for (const [, specifier] of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?"([^"]+)"/g)) {
      const next = map[specifier!] ?? (specifier!.startsWith("/") ? specifier : undefined)
      if (next) queue.push(next)
    }
  }
  return codes
}

/** Links `packages/solid-kit` of the copy as `@acme/solid-kit`, a package whose JSX is Solid's, and `packages/multi-kit` as `@acme/multi-kit`, one package with a `react/` and a `solid/` folder. */
async function linkKit(root: string): Promise<void> {
  await mkdir(join(root, "node_modules/@acme"), { recursive: true })
  await symlink(join(root, "packages/solid-kit"), join(root, "node_modules/@acme/solid-kit"))
  await symlink(join(root, "packages/multi-kit"), join(root, "node_modules/@acme/multi-kit"))
}

const islandTag = (name: string, library: string) =>
  new RegExp(`<hamur-island uid="i\\d+" component="#hamur-chunk/islands/${name}" library="${library}"`)

describe("island libraries · a React app hosting six other libraries", () => {
  let app: Fixture
  let warnings: string[] = []
  let inputs: string[] = []

  beforeAll(async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      app = await buildFixture(FIXTURE, {
        prepare: linkKit,
        config: { hooks: { "build:done": ({ client }) => void (inputs = Object.keys(client.metafile!.inputs)) } },
      })
      warnings = warn.mock.calls.map((call) => String(call[0]))
    } finally {
      warn.mockRestore()
    }
  }, 240_000)
  afterAll(() => app?.close())

  test("the build warns once of the stream rule on the page that holds an island, and of no other", () => {
    const values = { route: "/slow", library: "solid", pattern: `"/slow"` }
    expect(warnings.filter((line) => line.includes("HAMUR_W1359"))).toEqual([
      `[hamur] ${diagnostic("HAMUR_W1359", diagnostic("HAMUR_W1359", values))}`,
    ])
  })

  test("the client build holds no code of hamur dev", async () => {
    const names = inputs.map((input) => input.replaceAll("\\", "/"))
    expect(names.some((name) => name.endsWith("/runtime/define-islands.ts"))).toBe(true)
    expect(
      names.filter((name) => /\/runtime\/(?:island-hot|client-bundle|hot-updates)\.ts$|\/dev-modules\.js$/.test(name)),
    ).toEqual([])
    const dir = join(app.root, ".output/public")
    for await (const file of new Bun.Glob("**/*.js").scan(dir)) {
      const code = await readFile(join(dir, file), "utf8")
      for (const held of ["import.meta.hot", "__hamurReplaceIsland", "__hamurIslandLibrary", "DevChannel"])
        expect(code.includes(held) ? `${file} holds ${held}` : undefined).toBeUndefined()
    }
  })

  test("each island is rendered on the server by its own library's adapter inside the React page", async () => {
    const html = plain(await app.html("/"))
    expect(html).toMatch(/<button[^>]*id="react-host"[^>]*>React 1<\/button>/)
    for (const [name, library, text] of [
      ["vue/Counter", "vue", "Vue 1"],
      ["svelte/Counter", "svelte", "Svelte 2"],
      ["solid/Counter", "solid", "Solid 3"],
      ["angular/Counter", "angular", "Angular 4"],
      ["preact/Counter", "preact", "Preact 5"],
      ["html/Counter", "html", "Html 6"],
    ] as const) {
      expect(html).toMatch(islandTag(name, library))
      expect(html).toMatch(new RegExp(`${islandTag(name, library).source}[\\s\\S]*?>${text}</button>`))
    }
  })

  test("a .tsx file of a package whose package.json names solid-js compiles with Solid's JSX", async () => {
    const html = plain(await app.html("/"))
    expect(html).toMatch(new RegExp(`${islandTag("solid/KitCounter", "solid").source}[\\s\\S]*?>Kit 7</button>`))
  })

  test("one package's react/ and solid/ files compile each with its own library's JSX, in a React page and a Solid island", async () => {
    const html = plain(await app.html("/multi"))
    expect(html).toMatch(/<button[^>]*id="multi-react"[^>]*>Multi React 1<\/button>/)
    expect(html).toMatch(
      new RegExp(
        `${islandTag("solid/MultiTally", "solid").source}[\\s\\S]*?id="multi-solid"[^>]*>Multi Solid 2</button>`,
      ),
    )
  })

  test("an island of a layer's library folder renders on the layer's page", async () => {
    const html = plain(await app.html("/layer"))
    expect(html).toMatch(new RegExp(`${islandTag("solid/Badge", "solid").source}[\\s\\S]*?>Layer 0</button>`))
  })

  test("an app page imports an island of a layer's library folder by the app's own #app specifier", async () => {
    const html = plain(await app.html("/layer-island"))
    expect(html).toMatch(new RegExp(`${islandTag("solid/Badge", "solid").source}[\\s\\S]*?>Shared 0</button>`))
  })

  test("the page preloads the islands runtime and its eager islands' library chunks; a page without islands neither", async () => {
    const html = await app.html("/")
    const map = await islandChunkURLs(app)
    const urls = scriptURLs(html)
    expect(urls).toContain(map["#hamur-chunk/islands-runtime"])
    for (const library of ["vue", "svelte", "solid", "angular", "preact", "html"])
      expect(map[`#hamur-chunk/island-libraries/${library}`]).toBeString()
    expect(urls).not.toContain(map["#hamur-chunk/islands/solid/KitCounter"])
    const plainPage = await app.html("/plain")
    expect(scriptURLs(plainPage)).not.toContain(map["#hamur-chunk/islands-runtime"])
  })

  test("the React page's own code holds each island's reference, never its code", async () => {
    const html = await app.html("/")
    const map = await islandChunkURLs(app)
    const islandChunks = new Set(
      Object.entries(map)
        .filter(([name]) => name.startsWith("#hamur-chunk/island"))
        .map(([, url]) => url),
    )
    const page = await staticGraph(
      app,
      html,
      scriptURLs(html).filter((url) => !islandChunks.has(url)),
    )
    const code = page.join("\n")
    expect(code).toContain("islands/vue/Counter")
    for (const id of ["vue-counter", "svelte-counter", "solid-counter", "angular-counter", "preact-counter"])
      expect(code).not.toContain(id)
  })

  test("an island chosen from a glob over a library folder renders, and the page's chunk holds neither Solid nor the folder's helper", async () => {
    const html = await app.html("/pick?library=solid")
    expect(plain(html)).toMatch(new RegExp(`${islandTag("solid/Counter", "solid").source}[\\s\\S]*?>Picked 8</button>`))
    const chunks = await islandChunkURLs(app)
    const solid = await staticGraph(app, html, [
      chunks["#hamur-chunk/islands/solid/Counter"]!,
      chunks["#hamur-chunk/island-libraries/solid"]!,
    ])
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as Manifest
    const page = (await staticGraph(app, html, manifest.routes["pick"]!.js)).join("\n")
    expect(page).toContain("islands/solid/Counter")
    for (const held of ["solid-counter", "solid-format", "_$HY"]) {
      expect(solid.join("\n")).toContain(held)
      expect(page).not.toContain(held)
    }
  })

  test("typegen writes a project per island library, and the app's project reads each island as its reference", async () => {
    const read = async (file: string) =>
      (await Bun.file(join(app.root, ".hamur", file)).json()) as {
        compilerOptions: { paths: Record<string, string[]>; jsx?: string; jsxImportSource?: string }
        include: string[]
        exclude?: string[]
      }
    const solid = await read("tsconfig.islands-solid.json")
    expect(solid.compilerOptions.jsxImportSource).toBe("@solidjs/web")
    expect(solid.include).toEqual(["../app/islands/solid", "../layers/base/app/islands/solid", "../shared", "./types"])
    expect(solid.compilerOptions.paths["#app/islands/solid/*"]).toBeUndefined()
    expect(solid.compilerOptions.paths["#app/islands/vue/*"]).toEqual(["./islands/vue/*"])
    expect(solid.compilerOptions.paths["#base/islands/solid/*"]).toBeUndefined()
    expect(solid.compilerOptions.paths["#base/islands/vue/*"]).toEqual(["./islands/vue/*"])
    const layer = await read("tsconfig.layers-base.json")
    expect(layer.compilerOptions.paths["#base/islands/solid/*"]).toEqual(["./islands/solid/*"])
    expect(layer.exclude).toContain("../layers/base/app/islands/solid")
    const vue = await read("tsconfig.islands-vue.json")
    expect(vue.include).toEqual(["../app/islands/vue", "../shared", "./types"])
    const page = await read("tsconfig.app.json")
    expect(page.compilerOptions.paths["#app/islands/solid/*"]).toEqual(["./islands/solid/*"])
    expect(page.exclude).toContain("../app/islands/solid")
    expect(await Bun.file(join(app.root, ".hamur/islands/solid/Counter.ts")).text()).toContain(
      `islandReference("islands/solid/Counter", "solid")`,
    )
  })

  test("a page holding a foreign island is sent whole, where the same page without it streams", async () => {
    const chunksOf = async (path: string) => {
      const reader = (await app.fetch(path, { headers: { accept: "text/html" } })).body!.getReader()
      const decoder = new TextDecoder()
      const chunks: string[] = []
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
        chunks.push(decoder.decode(chunk.value, { stream: true }))
      return chunks
    }
    const streamed = await chunksOf("/slow-plain")
    expect(streamed.length).toBeGreaterThan(1)
    expect(streamed[0]).not.toContain("Late text")
    const whole = await chunksOf("/slow")
    expect(whole.length).toBe(1)
    expect(whole[0]).toContain("Late text")
  })

  test("an island reached through React.lazy renders on the server and its page preloads the islands runtime", async () => {
    const response = await app.fetch("/lazy", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toMatch(islandTag("vue/Counter", "vue"))
    expect(plain(html)).toContain("Lazy 30")
    expect(scriptURLs(html)).toContain((await islandChunkURLs(app))["#hamur-chunk/islands-runtime"])
  })

  test("a page sent whole writes a large React.lazy boundary in place, with no segment for a script to move", async () => {
    const html = await (await app.fetch("/lazy-long", { headers: { accept: "text/html" } })).text()
    expect(html).not.toContain('<template id="B:')
    expect(html).not.toContain('<div hidden id="S:')
    expect(plain(html)).toMatch(
      new RegExp(
        `<h1>Lazy long</h1>${islandTag("vue/Counter", "vue").source}[\\s\\S]*?>Lazy 30</button>[\\s\\S]*?<p>Line 300 of the text around the lazy island.</p><p>After the boundary</p></main>`,
      ),
    )
  })

  test("an island of the root not-found page renders on its 404", async () => {
    const response = await app.fetch("/nowhere", { headers: { accept: "text/html" } })
    expect(response.status).toBe(404)
    const html = await response.text()
    expect(html).toMatch(islandTag("svelte/Counter", "svelte"))
    expect(plain(html)).toContain("Lost 40")
  })
})

const HOSTS = {
  preact: ["react", "solid"],
  solid: ["react", "preact"],
  vue: ["react", "svelte"],
  svelte: ["vue", "solid"],
  angular: ["react", "vue"],
  html: ["react", "svelte"],
  qwik: ["react", "solid"],
} as const

for (const [host, [first, second]] of Object.entries(HOSTS)) {
  describe(`island libraries · a ${host} app hosting ${first} and ${second}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture(`islands-host-${host}`)
    }, 240_000)
    afterAll(() => app?.close())

    test("both islands render on the server by their own library, and the page preloads the islands runtime", async () => {
      const html = await app.html("/")
      const shown = plain(html)
      for (const [library, start] of [
        [first, 1],
        [second, 2],
      ] as const) {
        const label = `${library[0]!.toUpperCase()}${library.slice(1)}`
        expect(shown).toMatch(
          new RegExp(`${islandTag(`${library}/Counter`, library).source}[\\s\\S]*?>${label} ${start}</button>`),
        )
      }
      expect(scriptURLs(html)).toContain((await islandChunkURLs(app))["#hamur-chunk/islands-runtime"])
    })
  })
}

for (const [label, options] of [
  ["bun", {}],
  ["preset node served by node", { preset: "node", serve: "node" }],
] as const)
  describe(`island libraries · a page that resumes · ${label}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture("islands-host-qwik", options)
    }, 240_000)
    afterAll(() => app?.close())

    const scripts = (html: string) => [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(([, url]) => url!)
    const elements = (html: string) => html.match(/<hamur-island\b[^>]*>/g) ?? []

    test("the document loads the script that starts the islands and not the client entry, and preloads the islands", async () => {
      const html = await app.html("/")
      const chunks = await islandChunkURLs(app)
      expect(scripts(html)).toEqual([chunks["#hamur-chunk/islands-start"]!])
      expect(scriptURLs(html)).not.toContain(importMap(html)["#hamur-chunk/entry"])
      for (const key of ["islands/react/Counter", "islands/solid/Counter", "island-libraries/react", "islands-runtime"])
        expect(scriptURLs(html), key).toContain(chunks[`#hamur-chunk/${key}`])
    })

    test("each island's element is one Qwik never resumes into, with the island's HTML or none", async () => {
      for (const path of ["/", "/other"]) {
        const found = elements(await app.html(path))
        expect(found).toHaveLength(2)
        for (const tag of found) expect(tag).toContain('q:container="html"')
      }
      const html = plain(await app.html("/other"))
      expect(html).toMatch(/>React 11<\/button>/)
      expect(html).not.toContain("Solid 12")
      expect(html).toMatch(/<hamur-island [^>]*on="only"[^>]*><\/hamur-island>/)
    })

    test("a page with no island of another library loads no module script and preloads none", async () => {
      expect(scriptURLs(await app.html("/plain"))).toEqual([])
    })
  })

const failing = (files: Record<string, string>) =>
  buildFixture(FIXTURE, {
    prepare: async (root) => {
      await linkKit(root)
      for (const [path, text] of Object.entries(files)) {
        await mkdir(join(root, path, ".."), { recursive: true })
        await writeFile(join(root, path), text)
      }
    },
  })

test("an island of another library renders its document without the app library's component files", async () => {
  const app = await buildFixture(FIXTURE, {
    prepare: async (root) => {
      await linkKit(root)
      for (const [path, text] of Object.entries({
        "app/components/content/Alert.tsx": `import type { ReactNode } from "react"

export default function Alert({ children }: { children?: ReactNode }) {
  return <aside data-react-alert="">{children}</aside>
}
`,
        "app/islands/vue/Document.vue": `<script setup lang="ts">
import { MarkdownRenderer } from "@hamur/adapter-vue/markdown"
import type { MdRoot } from "hamur/markdown"

const value: MdRoot = ["root", {}, ["alert", {}, "Vue text"]]
</script>

<template>
  <section><MarkdownRenderer :value="value" /></section>
</template>
`,
        "app/pages/documents.tsx": `import { Island } from "@hamur/adapter-react"
import { MarkdownRenderer } from "@hamur/adapter-react/markdown"
import VueDocument from "#app/islands/vue/Document"

export default function Documents() {
  return (
    <main>
      <MarkdownRenderer value={["root", {}, ["alert", {}, "React text"]]} />
      <Island component={VueDocument} />
    </main>
  )
}
`,
      })) {
        await mkdir(join(root, path, ".."), { recursive: true })
        await writeFile(join(root, path), text)
      }
    },
  })
  try {
    const html = plain(await app.html("/documents"))
    expect(html).toMatch(/<aside data-react-alert="">React text<\/aside>/)
    expect(html).toMatch(new RegExp(`${islandTag("vue/Document", "vue").source}[\\s\\S]*?<section>[\\s\\S]*?Vue text`))
    expect(html.match(/<aside/g)).toHaveLength(1)
  } finally {
    await app.close()
  }
}, 240_000)

describe("island libraries · the build refuses", () => {
  test("a folder named after a library the config does not list", async () => {
    await expect(
      buildFixture(FIXTURE, {
        prepare: linkKit,
        config: { experimental: { islandLibraries: ["vue", "solid", "angular", "preact", "html"] } },
      }),
    ).rejects.toThrow("app/islands/svelte/ holds svelte islands, but experimental.islandLibraries does not list svelte")
  }, 120_000)

  test("a file its folder's library does not compile", async () => {
    await expect(failing({ "app/islands/vue/Wrong.svelte": "<p>wrong</p>\n" })).rejects.toThrow(
      "app/islands/vue/Wrong.svelte is a .svelte file in the vue folder; vue does not compile .svelte",
    )
  }, 120_000)

  test("an import of a library folder's file that is not an island", async () => {
    await expect(
      failing({
        "app/islands/solid/parts/format.ts": "export const format = (n: number) => String(n)\n",
        "app/pages/format.tsx":
          'import { format } from "#app/islands/solid/parts/format.ts"\n\nexport default function Format() {\n  return <p>{format(1)}</p>\n}\n',
      }),
    ).rejects.toThrow("HAMUR_E1354")
  }, 120_000)

  test("an island of another library imported by a relative path", async () => {
    await expect(
      failing({
        "app/pages/relative.tsx":
          'import { Island } from "@hamur/adapter-react"\nimport Counter from "../islands/solid/Counter.tsx"\n\nexport default function Relative() {\n  return <Island component={Counter} props={{ start: 1, label: "x" }} />\n}\n',
      }),
    ).rejects.toThrow(
      'app/pages/relative.tsx imports app/islands/solid/Counter.tsx as "../islands/solid/Counter.tsx"; import an island of another library as "#app/islands/solid/Counter", without an extension',
    )
  }, 120_000)

  test("an island that imports a file of another library", async () => {
    await expect(
      failing({
        "app/components/Card.tsx": "export default function Card() {\n  return <p>card</p>\n}\n",
        "app/islands/solid/WithCard.tsx":
          'import Card from "../../components/Card.tsx"\n\nexport default function WithCard() {\n  return <Card />\n}\n',
      }),
    ).rejects.toThrow(
      "app/islands/solid/WithCard.tsx imports app/components/Card.tsx, a react file; a solid island imports its own folder, packages and files of no library",
    )
  }, 120_000)

  test("a package whose package.json names two JSX libraries", async () => {
    await expect(
      failing({
        "packages/solid-kit/package.json": JSON.stringify({
          name: "@acme/solid-kit",
          private: true,
          type: "module",
          exports: "./src/index.tsx",
          peerDependencies: { "solid-js": "*", react: "*" },
        }),
      }),
    ).rejects.toThrow("HAMUR_E1357")
  }, 120_000)
})

describe("island libraries · a project root reached through a symlink", () => {
  let app: Fixture
  let home = ""

  beforeAll(async () => {
    home = await mkdtemp(join(tmpdir(), "hamur-island-link-"))
    await mkdir(join(home, "real"))
    await link(join(home, "real"), join(home, "tmp"))
    const variables = ["TMPDIR", "TEMP", "TMP"]
    const saved = variables.map((name) => [name, process.env[name]] as const)
    for (const name of variables) process.env[name] = join(home, "tmp")
    try {
      app = await buildFixture(FIXTURE, { prepare: linkKit })
    } finally {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  }, 240_000)
  afterAll(async () => {
    await app?.close()
    await rm(home, { recursive: true, force: true })
  })

  test("an app page imports an island of a layer's library folder by the app's own #app specifier", async () => {
    expect(app.root.startsWith(join(home, "tmp"))).toBe(true)
    const html = plain(await app.html("/layer-island"))
    expect(html).toMatch(new RegExp(`${islandTag("solid/Badge", "solid").source}[\\s\\S]*?>Shared 0</button>`))
  })
})
