import { createAppContext, createHead, createState, type AdapterServerEntry, type ResolvedRoute } from "hamur/adapter"

type RenderComponent = NonNullable<AdapterServerEntry["renderComponent"]>

export interface ComponentRequest {
  /** `<page>`: the path below `baseURL`, `index` for `/`. */
  page: string
  origin: string
  /** `app.baseURL` with its trailing slash. */
  baseURL: string
}

const COMMENT = /<!--[\s\S]*?-->/g
const HYDRATION_KEY = /\s_hk(?:="[^"]*"|=[^\s>"]*)?(?=[\s>/])/g

const QWIK_CONTAINER = /^<hamur-component q:container=[^>]*>([\s\S]*)<\/hamur-component>$/
const TAG = /<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g
const ATTRIBUTE = /\s+([^\s=/>"']+)(?:="[^"]*")?/g

/** Qwik's container and its `q:`, `q-` and `:` attributes: no XML parser reads them, and the container's id differs in every render. */
function withoutQwikContainer(html: string): string {
  const inside = QWIK_CONTAINER.exec(html)?.[1]
  if (inside === undefined) return html
  return inside.replace(TAG, (tag) =>
    tag.replace(ATTRIBUTE, (attribute, name: string) => (/^(?::|q[:-])/.test(name) ? "" : attribute)),
  )
}

/** The renderers' hydration aids: the comment markers of React, Vue, Svelte and Solid, Solid's `_hk` and Qwik's container; a template's text is escaped, so no `<!--` of its own survives as a comment. */
export function withoutHydrationMarkers(html: string): string {
  return withoutQwikContainer(html.replace(COMMENT, "").replace(HYDRATION_KEY, ""))
}

/** `component` rendered to HTML by the adapter's `renderComponent` as a root of its own, for the request's page, with no hydration markers; the library escapes every prop. */
export async function renderOgComponent(
  renderComponent: RenderComponent,
  component: unknown,
  props: Record<string, unknown>,
  request: ComponentRequest,
): Promise<string> {
  const path = request.page === "index" ? "/" : `/${request.page}`
  const route = {
    name: "og-image",
    path,
    fullPath: path,
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } as ResolvedRoute
  const app = createAppContext({
    state: createState(),
    config: { public: {} },
    head: createHead({ baseURL: request.baseURL }),
  })
  const { html } = await renderComponent(component, props, {
    app,
    url: new URL(`${request.baseURL}${request.page === "index" ? "" : request.page}`, request.origin),
    route,
    baseURL: request.baseURL,
    idPrefix: "og",
  })
  return withoutHydrationMarkers(html)
}
