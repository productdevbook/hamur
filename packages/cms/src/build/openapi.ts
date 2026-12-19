import type { HamurContext } from "hamur/kit"

/** The scheme the routes of `/api/_cms/` name in their `security`, for the document of `server.openapi`; the app's own of that name wins. */
export function setupOpenAPI({ options: { server } }: HamurContext): void {
  if (!server.openapi) return
  const { components = {} } = server.openapi as { components?: Record<string, Record<string, unknown>> }
  const accessToken = { type: "http", scheme: "bearer", description: "An access token of @hamur/auth" }
  server.openapi = {
    ...server.openapi,
    components: { ...components, securitySchemes: { accessToken, ...components.securitySchemes } },
  }
}
