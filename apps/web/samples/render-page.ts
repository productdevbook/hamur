interface RenderedPage {
  status: number
  headers: Headers
  html: string
  payload: unknown
  redirect?: string
}

interface ServerEntry {
  renderPage(request: Request, options?: { context?: Record<string, unknown>; address?: string }): Promise<RenderedPage>
}

const entry = "./.output/server/index.mjs"

export async function render(path: string, tenant: string): Promise<string> {
  const { renderPage } = (await import(entry)) as ServerEntry
  const page = await renderPage(new Request(new URL(path, "http://localhost")), { context: { tenant } })
  return page.redirect ?? page.html
}
