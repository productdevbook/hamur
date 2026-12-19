import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { basename, join } from "node:path"
import type { Manifest } from "../packages/hamur/src/build/context.ts"
import type { ChunkGraph } from "../packages/hamur/src/runtime/preload.ts"
import { parse } from "../packages/hamur/src/shared/serialize.ts"
import { buildFixture, writeDoorFiles, type Fixture } from "./utils/app.ts"
import { gzipSizes, staticGraph, type GraphFile } from "./utils/static-graph.ts"

const LIST = "hamur-virtual:#hamur/markdown-components"
const MARKS = {
  alert: "HAMUR_ALERT_MARK",
  badge: "HAMUR_BADGE_MARK",
  note: "HAMUR_NOTE_MARK",
  props: "HAMUR_PROPS_MARK",
}

const component = (name: string, mark: string) =>
  `import "./${name}.css"\n\nexport default ({ children = "" }: { children?: string }): string => \`<aside data-mark="${mark}">\${children}</aside>\`\n`
const sheet = (name: string) => `.sheet-${name} { color: red }\n`

const COMPONENTS: Record<string, string> = {
  "app/components/content/Alert.ts": component("alert", MARKS.alert),
  "app/components/content/alert.css": sheet("alert"),
  "app/components/content/Alert.props.ts": `export const props = { mark: "${MARKS.props}" }\n`,
  "app/components/content/Badge.ts": component("badge", MARKS.badge),
  "app/components/content/badge.css": sheet("badge"),
  "app/components/content/Note.ts": component("note", MARKS.note),
  "app/components/content/note.css": sheet("note"),
}

const page = (name: string, meta = "") => `import { MarkdownRenderer } from "@hamur/adapter-html/markdown"
import "./documents.css"
${meta}
export default function Page(): string {
  return \`<main>\${MarkdownRenderer({ value: ["root", {}, ["${name}", {}, "text"]] })}</main>\`
}
`

const PAGES: Record<string, string> = {
  "app/pages/documents.css": sheet("page"),
  "app/pages/document-alert.ts": page("alert"),
  "app/pages/document-badge.ts": page("badge"),
  "app/pages/document-still.ts": page("alert", 'export const meta = { hydrate: "islands" }\n'),
  "app/pages/document-turn.ts": `import { useData } from "@hamur/adapter-html"
import { MarkdownRenderer } from "@hamur/adapter-html/markdown"

export default function Page(): string {
  const { name } = useData() as unknown as { name: string }
  return \`<main>\${MarkdownRenderer({ value: ["root", {}, [name, {}, "text"]] })}</main>\`
}
`,
  "app/pages/document-turn.load.ts": `let calls = 0
export const serialization = "never"
export const load = () => ({ name: calls++ % 2 ? "badge" : "alert" })
`,
}

const readManifest = async (app: Fixture): Promise<Manifest> =>
  (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as Manifest

/** The sheets the document links, each by the `.sheet-<name>` rules its file holds. */
async function linkedSheets(app: Fixture, html: string): Promise<string[]> {
  const urls = [
    ...html.matchAll(/<link rel="stylesheet"[^>]* href="([^"]+)"|<link [^>]*href="([^"]+)"[^>]* rel="stylesheet"/g),
  ]
  const texts = await Promise.all(
    urls.map((match) => Bun.file(join(app.root, ".output/public", match[1] ?? match[2]!)).text()),
  )
  return texts.flatMap((text) => [...text.matchAll(/\.sheet-(\w+)/g)].map((match) => match[1]!))
}

describe("the components of documents an html app renders at run time", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile

  beforeAll(async () => {
    app = await buildFixture("islands-html", {
      prepare: (root) => writeDoorFiles(root, { ...COMPONENTS, ...PAGES }),
      config: {
        build: { minChunkSize: 0 },
        routeRules: { "/document-turn": { prerender: true } },
        hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) },
      },
    })
  }, 240_000)
  afterAll(() => app?.close())

  const marksOf = async (path: string) => {
    const code = (await staticGraph(app.root, await app.html(path))).map((file) => file.code).join("\n")
    return Object.entries(MARKS).flatMap(([name, mark]) => (code.includes(mark) ? [name] : []))
  }

  /** The list and the module that reads it, when a file of `graph` holds code of them. */
  const rendererInputs = (graph: GraphFile[]) => {
    const inputs = new Map(
      Object.entries(metafile.outputs).map(([path, output]) => [
        basename(path),
        Object.entries(output.inputs).flatMap(([input, { bytesInOutput }]) => (bytesInOutput > 0 ? [input] : [])),
      ]),
    )
    return graph
      .flatMap(({ url }) => inputs.get(basename(url)) ?? [])
      .filter((input) => input === LIST || input.endsWith("app/document-components.ts"))
  }

  test("a page requests the chunk of each component its document names and of no other", async () => {
    expect(await marksOf("/document-alert")).toEqual(["alert"])
    expect(await marksOf("/document-badge")).toEqual(["badge"])
  })

  test("a payload file whose data a second render wrote names the components of both renders", async () => {
    const text = await Bun.file(join(app.root, ".output/public/document-turn/_payload.json")).text()
    const { data, documentComponents } = parse(text) as {
      data: Record<string, { name: string }>
      documentComponents: string[]
    }
    expect(documentComponents).toContain(data["document-turn"]!.name)
    expect(documentComponents).toEqual(["alert", "badge"])
  })

  test("a page without a renderer requests neither the list nor a component", async () => {
    const graph = await staticGraph(app.root, await app.html("/full"))
    expect(graph.length).toBeGreaterThan(0)
    expect(rendererInputs(graph)).toEqual([])
    const withRenderer = rendererInputs(await staticGraph(app.root, await app.html("/document-alert")))
    expect(withRenderer).toContain(LIST)
    expect(withRenderer.some((input) => input.endsWith("app/document-components.ts"))).toBe(true)
    expect(await marksOf("/full")).toEqual([])
    expect(await app.html("/full")).not.toContain("documentComponents")
  })

  test("the document preloads the component's chunk and links its stylesheet in front of the page's", async () => {
    const { documentComponents } = await readManifest(app)
    expect(Object.keys(documentComponents!).toSorted()).toEqual(["alert", "badge", "note"])
    const html = await app.html("/document-alert")
    for (const url of documentComponents!.alert!.js) expect(html).toContain(`<link rel="modulepreload" href="${url}"`)
    expect(html).toContain('"documentComponents":["alert"]')
    expect(await linkedSheets(app, html)).toEqual(["alert", "page"])
  })

  test("the page's own stylesheet holds no component's rules, and no chunk prefetches a component", async () => {
    const { routes, importMap } = await readManifest(app)
    const css = await Promise.all(
      routes["document-alert"]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
    )
    expect(css.join("\n").match(/\.sheet-\w+/g)).toEqual([".sheet-page"])
    const graph = (await Bun.file(
      join(app.root, ".output/public", importMap!["#hamur-chunk/graph"]!),
    ).json()) as ChunkGraph
    const prefetched = Object.values(graph.dynamic ?? {}).flatMap((targets) => targets.map((at) => graph.keys[at]!))
    expect(graph.keys.filter((key) => key.startsWith("component/"))).toEqual([
      "component/alert",
      "component/badge",
      "component/note",
    ])
    expect(prefetched.filter((key) => key.startsWith("component/"))).toEqual([])
  })

  test("the entry that makes the component chunks leaves no file", () => {
    const entries = Object.values(metafile.outputs).map((output) => output.entryPoint ?? "")
    expect(entries.filter((entry) => entry.includes("component-chunks"))).toEqual([])
  })

  test("an island page requests no component and links the stylesheets of the names alone", async () => {
    const html = await app.html("/document-still")
    expect(html).toContain(MARKS.alert)
    expect(await marksOf("/document-still")).toEqual([])
    expect(html).not.toMatch(/rel="modulepreload" href="[^"]*[Aa]lert/)
    expect(await linkedSheets(app, html)).toEqual(["alert", "page"])
  })

  test("no client file holds a .props file", async () => {
    const root = join(app.root, ".output/public")
    const scripts = (await readdir(root, { recursive: true })).filter((name) => name.endsWith(".js"))
    const texts = await Promise.all(scripts.map((name) => Bun.file(join(root, name)).text()))
    expect(texts.filter((text) => text.includes(MARKS.props))).toEqual([])
  })
})

test("an app with component files and no run-time renderer builds no list for the browser", async () => {
  let metafile: Bun.BuildMetafile | undefined
  const app = await buildFixture("islands-html", {
    prepare: (root) =>
      writeDoorFiles(root, { ...COMPONENTS, "app/pages/document-page.md": "# Page\n\n::alert\ntext\n::\n" }),
    config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
  })
  try {
    expect(Object.keys(metafile!.inputs)).not.toContain(LIST)
    const entries = Object.values(metafile!.outputs).map((output) => output.entryPoint ?? "")
    expect(entries.filter((entry) => entry.includes("components/content/"))).toEqual([])
    expect(await app.html("/document-page")).toContain(MARKS.alert)
    expect(await linkedSheets(app, await app.html("/document-page"))).toContain("alert")
  } finally {
    await app.close()
  }
}, 240_000)

test("a renderer that a plugin's module imports after its own wait gets the components", async () => {
  const late: Bun.BunPlugin = {
    name: "late-renderer",
    setup(build) {
      build.onLoad({ filter: /late-renderer\.ts$/ }, async (args) => {
        await args.defer()
        return { contents: await Bun.file(args.path).text(), loader: "ts" }
      })
    },
  }
  const app = await buildFixture("islands-html", {
    prepare: (root) =>
      writeDoorFiles(root, {
        ...COMPONENTS,
        "app/late-renderer.ts": 'export { MarkdownRenderer } from "@hamur/adapter-html/markdown"\n',
        "app/pages/documents.css": PAGES["app/pages/documents.css"]!,
        "app/pages/document-late.ts": page("alert").replace("@hamur/adapter-html/markdown", "../late-renderer.ts"),
      }),
    config: { hooks: { "build:client:config": (config) => void (config.plugins = [late, ...(config.plugins ?? [])]) } },
  })
  try {
    const html = await app.html("/document-late")
    expect(html).toContain(MARKS.alert)
    expect(html).toContain('"documentComponents":["alert"]')
    const code = (await staticGraph(app.root, html)).map((file) => file.code).join("\n")
    expect(code).toContain(MARKS.alert)
  } finally {
    await app.close()
  }
}, 240_000)

test("a page whose document names a component with an island of a library folder is in foreignIslands", async () => {
  const app = await buildFixture("islands-host-html", {
    prepare: (root) =>
      writeDoorFiles(root, {
        "app/components/content/Tally.ts": `import { island } from "@hamur/adapter-html"
import Counter from "#app/islands/react/Counter"

export default (): string => \`<aside>\${island(Counter, { start: 1, label: "Tally" })}</aside>\`
`,
        "app/pages/documents.css": PAGES["app/pages/documents.css"]!,
        "app/pages/document-tally.ts": page("tally"),
        "app/pages/plain.ts": 'export default (): string => "<p>plain</p>"\n',
      }),
  })
  try {
    const { foreignIslands } = await readManifest(app)
    expect(foreignIslands).toContain("document-tally")
    expect(foreignIslands).not.toContain("plain")
  } finally {
    await app.close()
  }
}, 240_000)

test("a page that stays on the server renders a component that imports hamur/server, with its stylesheet", async () => {
  const app = await buildFixture("server-only-pages-react", {
    prepare: async (root) => {
      await Bun.write(join(root, "app/heavy.ts"), 'export const HEAVY = "heavy"\n')
      await writeDoorFiles(root, {
        "app/components/content/Alert.tsx": `import { defineHandler } from "hamur/server"
import "./alert.css"

export default function Alert() {
  return <aside>{\`${MARKS.alert} \${typeof defineHandler}\`}</aside>
}
`,
        "app/components/content/alert.css": sheet("alert"),
        "app/components/content/Badge.tsx":
          'import "./badge.css"\n\nexport default function Badge() {\n  return <i>badge</i>\n}\n',
        "app/components/content/badge.css": sheet("badge"),
        "app/pages/document.tsx": `import { MarkdownRenderer } from "@hamur/adapter-react/markdown"

export const meta = { serverOnly: true }

export default function Page() {
  return <MarkdownRenderer value={["root", {}, ["alert", {}]]} />
}
`,
      })
    },
  })
  try {
    const html = await app.html("/document")
    expect(html).toContain(`${MARKS.alert} function`)
    expect(await linkedSheets(app, html)).toEqual(["alert"])
    expect(html).not.toContain("documentComponents")
    const code = (await staticGraph(app.root, html)).map((file) => file.code).join("\n")
    expect(code).not.toContain(MARKS.alert)
  } finally {
    await app.close()
  }
}, 240_000)

const REACT_APP: Record<string, string> = {
  "app/heavy.ts": 'export const HEAVY = "heavy"\n',
  "app/components/content/Alert.tsx": `import type { ReactNode } from "react"
import "./alert.css"

export default function Alert({ children }: { children?: ReactNode }) {
  return <aside data-mark="${MARKS.alert}">{children}</aside>
}
`,
  "app/components/content/alert.css": sheet("alert"),
  "app/pages/document.tsx": `import { MarkdownRenderer } from "@hamur/adapter-react/markdown"

export default function Page() {
  return <MarkdownRenderer value={["root", {}, ["alert", {}, "text"]]} />
}
`,
  "app/pages/plain.tsx": "export default function Plain() {\n  return <p>plain</p>\n}\n",
}

test.each([
  ["html", "islands-html", { ...COMPONENTS, ...PAGES }, ["/document-alert", "/full"]],
  ["react", "server-only-pages-react", REACT_APP, ["/document", "/plain"]],
] as const)(
  "%s: the entry of the component chunks adds no code to a page, with and without a renderer",
  async (library, fixture, files, paths) => {
    /** The first files of each page; without the entry the list imports the components itself. */
    const measured = async (entry: boolean) => {
      const app = await buildFixture(fixture, {
        prepare: (root) => writeDoorFiles(root, { ...files }),
        config: {
          hooks: {
            "build:client:config": (config) => {
              if (!entry) config.entrypoints = config.entrypoints.filter((id) => id !== "#hamur/component-chunks")
            },
          },
        },
      })
      try {
        return await Promise.all(
          paths.map(async (path) => {
            const sizes = gzipSizes(await staticGraph(app.root, await app.html(path)))
            return { path, requests: sizes.length, bytes: sizes.reduce((sum, { bytes }) => sum + bytes, 0) }
          }),
        )
      } finally {
        await app.close()
      }
    }
    const without = await measured(false)
    const own = await measured(true)
    for (const [at, { path, requests, bytes }] of own.entries()) {
      const before = without[at]!
      console.log(
        `size: ${library} ${path}: ${before.requests} files, ${before.bytes} B gzipped without the entry; ${requests} files, ${bytes} B with it`,
      )
      // Each further file costs its own gzip header and import lines.
      expect(bytes).toBeLessThan(before.bytes + 1024 * Math.max(1, requests - before.requests))
    }
  },
  480_000,
)
