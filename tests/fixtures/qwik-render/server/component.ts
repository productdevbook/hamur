import { renderComponent } from "@hamur/adapter-qwik/server"
import { defineHandler } from "hamur/server"
import { Caught } from "../app/components/caught.tsx"

/** A component rendered alone, as a mail template is: `?throws=1` renders the one whose Catch catches. */
export const getApiComponent = defineHandler({
  route: "/api/component",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const url = new URL(event.request.url)
    const ctx = { app: { config: {} }, url, route: {}, baseURL: "/", idPrefix: "c" } as never
    try {
      const { html } = await renderComponent(Caught, { throws: url.searchParams.get("throws") === "1" }, ctx)
      return { html }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  },
})
