import { renderComponent } from "@hamur/adapter-qwik/server"
import { defineHandler } from "hamur/server"
import { NamedLinkAlone, PathLinkAlone, RouteAlone } from "../app/components/alone.tsx"
import { Caught } from "../app/components/caught.tsx"

/**
 * A component rendered alone, as a mail template is: `?throws=1` renders the one whose Catch catches, `?alone=route` one that
 * calls `useRoute()`, `?alone=link` one with a `Link` to a named route and `?alone=path` one with a `Link` to a path, whose
 * context gives an `href`.
 */
export const getApiComponent = defineHandler({
  route: "/api/component",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const url = new URL(event.request.url)
    const ctx = { app: { config: {} }, url, route: {}, baseURL: "/", idPrefix: "c" } as never
    const shown = { ...(ctx as object), href: (path: string) => `/shown${path}` } as never
    try {
      const alone = url.searchParams.get("alone")
      const { html } =
        alone === "route"
          ? await renderComponent(RouteAlone, {}, ctx)
          : alone === "link"
            ? await renderComponent(NamedLinkAlone, {}, ctx)
            : alone === "path"
              ? await renderComponent(PathLinkAlone, {}, shown)
              : await renderComponent(Caught, { throws: url.searchParams.get("throws") === "1" }, ctx)
      return { html }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  },
})
