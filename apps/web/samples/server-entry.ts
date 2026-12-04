interface ServerEntry {
  fetch(request: Request): Promise<Response>
  listen(options?: { port?: number; host?: string }): Promise<{ url: string; close(): Promise<void> }>
}

const entry = "./.output/server/index.mjs"
const { fetch: handle, listen } = (await import(entry)) as ServerEntry

export const server = Bun.serve({ port: 8080, fetch: handle })

export async function smokeTest(): Promise<number> {
  const app = await listen({ port: 0, host: "127.0.0.1" })
  const { status } = await fetch(app.url)
  await app.close()
  return status
}
