import { defineHandler, readAsset, useStorage } from "hamur/server"
import fontUrl from "../fonts/mono.woff2"

const split = (path: string | string[]): [mount: string, key: string] => {
  const [mount, ...rest] = Array.isArray(path) ? path : path.split("/")
  return [`assets:${mount}`, rest.join("/")]
}

export const apiAsset = defineHandler({
  route: "/api/asset/**:path",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    const [mount, key] = split(event.params.path!)
    const bytes = await useStorage(mount).getItemRaw(key)
    return bytes ? new Response(bytes) : new Response(null, { status: 404 })
  },
})

export const apiItem = defineHandler({
  route: "/api/item/**:path",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    const [mount, key] = split(event.params.path!)
    return Response.json({ value: (await useStorage(mount).getItem(key)) ?? null })
  },
})

export const apiKeys = defineHandler({
  route: "/api/keys/:mount",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    return Response.json(await useStorage(`assets:${event.params.mount}`).getKeys())
  },
})

export const apiWrite = defineHandler({
  route: "/api/write/:mount",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    const storage = useStorage(`assets:${event.params.mount}`)
    const failures: string[] = []
    for (const run of [
      () => storage.setItem("x", "y"),
      () => storage.setItemRaw("x", new Uint8Array(1)),
      () => storage.removeItem("data.json"),
      () => storage.clear(),
    ]) {
      try {
        await run()
      } catch (error) {
        failures.push(`${(error as Error).name}: ${(error as Error).message}`)
      }
    }
    return Response.json(failures)
  },
})

export const apiFont = defineHandler({
  route: "/api/font",
  method: "*",
  raw: true,
  handler() {
    return readAsset(fontUrl)
  },
})

export const apiFontMissing = defineHandler({
  route: "/api/font-missing",
  method: "*",
  raw: true,
  async handler() {
    return new Response(String((await readAsset(fontUrl.replace("mono", "none"))).status))
  },
})

export const apiFontUrl = defineHandler({
  route: "/api/font-url",
  method: "*",
  raw: true,
  handler() {
    return new Response(fontUrl)
  },
})
