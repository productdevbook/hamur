import { defineHandler, getCookie, useEvent } from "hamur/server"

export function requestPath(): string {
  return useEvent().url.pathname
}

export async function currentTheme(): Promise<{ theme: string; path: string }> {
  await Promise.resolve()
  return { theme: getCookie("theme") ?? "light", path: requestPath() }
}

export const theme = defineHandler({
  method: "GET",
  handler: () => currentTheme(),
})
