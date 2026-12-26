import { assetPlugin, cssAssetUrl, devAssetUrl } from "../build/assets.ts"
import type { HamurContext } from "../build/context.ts"
import { queryPlugin } from "../build/query.ts"
import { wasmPlugin } from "../build/wasm.ts"
import { contentType, etagOf, matchesETag } from "../shared/static.ts"

export interface DevAssets {
  /** The asset URL of a file, recorded for `serve`; `hamur-query` and the core transform `hamur:asset-url` write through it. */
  url(file: string): Promise<string>
  /** `hamur-query`, registered first in the dev client build. */
  query: Bun.BunPlugin
  /** `hamur-query` of the SSR build, where `?worker` is a class that throws. */
  serverQuery: Bun.BunPlugin
  /** `hamur-wasm` of the dev client, after `query`: the asset URL compiled in the browser. */
  wasm: Bun.BunPlugin
  /** `hamur-wasm` of the SSR build, after `serverQuery`: the source file read from disk. */
  serverWasm: Bun.BunPlugin
  /** Registered in both dev builds, before the adapter plugins. */
  plugin: Bun.BunPlugin
  /** Answers GET and HEAD of a URL the plugin recorded; undefined for any other request. */
  serve(request: Request): Promise<Response | undefined>
}

/** Bun's dev bundler names an imported file by a hash the SSR build cannot know, so both builds get this URL instead. */
export function createDevAssets(hamur: HamurContext): DevAssets {
  const files = new Map<string, string>()
  const url = async (file: string): Promise<string> => {
    const assetUrl = devAssetUrl(hamur, file)
    // The path a request for the URL has, which also encodes what the base URL leaves to the browser.
    files.set(new URL(assetUrl, "http://dev").pathname, file)
    return assetUrl
  }
  return {
    url,
    query: queryPlugin(hamur, url, "client"),
    serverQuery: queryPlugin(hamur, url, "server"),
    wasm: wasmPlugin(hamur, url, "client"),
    serverWasm: wasmPlugin(hamur, url, "server"),
    plugin: assetPlugin(hamur, "hamur-dev-assets", url, cssAssetUrl(hamur, url)),
    async serve(request) {
      if (request.method !== "GET" && request.method !== "HEAD") return undefined
      const path = files.get(new URL(request.url).pathname)
      if (!path) return undefined
      const file = Bun.file(path)
      const info = await file.stat().catch(() => undefined)
      if (!info?.isFile()) return new Response("Not found", { status: 404 })
      const etag = etagOf({ size: info.size, mtimeMs: info.mtimeMs })
      const headers = new Headers({ "cache-control": "no-cache", etag })
      if (matchesETag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers })
      headers.set("content-type", contentType(path))
      headers.set("content-length", String(info.size))
      return new Response(request.method === "HEAD" ? null : file, { headers })
    },
  }
}
