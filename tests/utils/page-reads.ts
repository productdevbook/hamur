import { param, read, type Reads } from "../../packages/hamur/src/app/read.ts"
import type { RenderEntry } from "../../packages/hamur/src/adapter/types.ts"

/** The declarations of a page, of the layout above it and of the page's slot. */
export const DECLARATIONS: Reads[] = [
  { post: read((input: { id: string }) => input.id, { id: param("id") }) },
  { user: read(() => "") },
  { tag: read(() => "") },
]
const [OWN, ABOVE, SIDE] = [
  { post: { code: true, i: { id: { "~p": "id" } } } },
  { user: { code: true } },
  { tag: { code: true } },
] as Array<NonNullable<RenderEntry["reads"]>>

/** Every text `shown` gave, in order. */
export const seen: string[] = []

/** What a component shows: for each of `DECLARATIONS` the data its call gives, or the number of the error it throws. */
export function shown(label: string, calls: Array<() => unknown>): string {
  const values = calls.map((call) => {
    try {
      return Object.values(call() as Record<string, unknown>).join()
    } catch (error) {
      return (error as { code?: string }).code?.replace("HAMUR_", "") ?? String(error)
    }
  })
  const text = `${label}: ${values.join(" ")}`
  seen.push(text)
  return text
}

const VALUES = { "layout:default": { user: "ada" }, blog: { post: "hi" }, "blog@side": { tag: "new" } }

/**
 * A layout with reads around a page with reads and a slot. `Case` writes `shown(label, …)` in an `<i>` (its label is `boundary` without
 * the prop), then its children, then with the prop `side` the outlet of the slot `side`; `Broken` throws while it renders.
 */
export function readsPages(Case: unknown, Broken: unknown) {
  const layout: RenderEntry = {
    id: "layout:default",
    component: Case,
    props: { label: "layout" },
    reads: ABOVE,
  }
  const error = { status: 500, message: "broke" }
  const side: RenderEntry = { id: "blog@side", component: Case, props: { label: "side" }, reads: SIDE }
  const page = (components: RenderEntry[]) => ({ components, payload: { data: {}, reads: { ...VALUES } } })
  return {
    levels: page([
      layout,
      {
        id: "blog",
        component: Case,
        props: { label: "page", side: true },
        reads: OWN,
        outlets: { side: { components: [side] } },
      },
    ]),
    caughtByTheRender: page([layout, { id: "blog", component: Broken, reads: OWN, boundary: { error: Case } }]),
    caughtByTheLoad: page([
      layout,
      { id: "blog:error", caught: "error", component: Case, props: { error, clearError: () => {} } },
    ]),
  }
}

export const LEVELS = ["layout: E3082 ada E3082", "page: hi ada E3082", "side: hi ada new"]
export const COVERED = ["layout: E3082 ada E3082", "boundary: E3083 ada E3083"]

/** The texts of the `<i>` elements of `html`. */
export const italics = (html: string): string[] =>
  [...html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<i\b[^>]*>([^<]*)<\/i>/g)].map((match) => match[1]!.trim())

const route = (name: string) => ({
  name,
  path: `/${name}`,
  fullPath: `/${name}`,
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [{ name, path: `/${name}`, meta: {} }],
})

/** The context of a server render or of a client update. */
export const readsContext = (name: string, page: { components: RenderEntry[]; payload: object }) => ({
  url: new URL(`http://localhost/${name}`),
  route: route(name),
  tree: { components: page.components },
  payload: page.payload,
  head: {},
  app: { event: { response: { status: 200, statusText: undefined, headers: new Headers() } } },
  stream: false,
  baseURL: "/",
  href: (to: string) => to,
})

/** Three components of one app: a layout that renders its outlet, and two that call `shown` with their prop `label`; `Plain` calls nothing. */
export interface NavigationComponents {
  Layout: unknown
  Leaving: unknown
  Plain: unknown
  Twin: unknown
}

/** Client navigations: what each page showed, without what it showed before. */
export async function navigations(
  { Layout, Leaving, Plain, Twin }: NavigationComponents,
  open: (context: ReturnType<typeof readsContext>, first: boolean) => unknown,
): Promise<string[][]> {
  const layout: RenderEntry = { id: "layout:default", component: Layout, reads: ABOVE }
  const twin = (id: string, reads?: RenderEntry["reads"]): RenderEntry => ({
    id,
    component: Twin,
    props: { label: "twin" },
    ...(reads ? { reads } : {}),
  })
  const steps: Array<[name: string, components: RenderEntry[], reads?: object]> = [
    ["leaving", [layout, { id: "leaving", component: Leaving, props: { label: "leaving" } }], VALUES],
    ["plain", [layout, { id: "plain", component: Plain, props: { label: "leaving" } }]],
    ["a", [twin("a", OWN)], { a: { post: "hi" } }],
    ["b", [twin("b")]],
    ["a", [twin("a", OWN)]],
    ["a", [twin("a", OWN)], { a: { post: "ho" } }],
  ]
  const result: string[][] = []
  let before: string | undefined
  for (const [index, [name, components, reads]] of steps.entries()) {
    seen.length = 0
    const payload = reads ? { data: {}, reads } : { data: {} }
    await open(readsContext(name, { components, payload }), index === 0)
    await new Promise((resolve) => setTimeout(resolve, 60))
    result.push([...new Set(seen)].filter((text) => text !== before))
    before = seen.at(-1) ?? before
  }
  return result
}

export const NAVIGATED = [
  ["leaving: E3082 ada E3082"],
  [],
  ["twin: hi E3082 E3082"],
  ["twin: E3082 E3082 E3082"],
  ["twin: E3081 E3082 E3082"],
  ["twin: ho E3082 E3082"],
]

/** What a `test/reads-client.ts` printed. */
export async function runClient(path: string, ...flags: string[]): Promise<unknown> {
  const run = Bun.spawn(["bun", ...flags, path], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  if (err || code !== 0) throw new Error(`${path} exited with ${code}: ${err}`)
  return JSON.parse(out)
}
