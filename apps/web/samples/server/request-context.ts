import { defineHandler, getCookie, useEvent } from "hamur/server"

export function requestPath(): string {
  return useEvent().url.pathname
}

export async function currentSession(): Promise<{ id: string; path: string } | null> {
  await Promise.resolve()
  const id = getCookie("sid")
  return id ? { id, path: requestPath() } : null
}

export const whoAmI = defineHandler({
  method: "GET",
  handler: () => currentSession(),
})
