import { deploymentInit } from "./data.ts"
import type { FixedParams } from "../shared/fixed-params.ts"
import type { FixedSource } from "./routes.ts"

/** Stands in for the build id in `hamur dev`, which has none. */
export const DEV_PARAMS_ID = "dev"

/** `<baseURL><buildAssetsDir>params/<build id>/<route name>.json`. */
export function fixedParamsURL(baseURL: string, buildAssetsDir: string, buildId: string, name: string): string {
  const dir = buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return `${baseURL.replace(/\/*$/, "")}/${dir ? `${dir}/` : ""}params/${encodeURIComponent(buildId)}/${encodeURIComponent(name)}.json`
}

/** The param sets of a route with `dynamicParams = false`, read from their file once per route for the life of the page; a failed read is tried again by the next navigation, as is every read in `hamur dev`, where the entries may change. */
export function createFixedSource(baseURL: string, buildAssetsDir: string, buildId: string | undefined): FixedSource {
  const reading = new Map<string, Promise<FixedParams>>()
  return (route) => {
    if (route.fixedParams !== true || buildId === undefined) return undefined
    let read = reading.get(route.name)
    if (!read) {
      const url = fixedParamsURL(baseURL, buildAssetsDir, buildId, route.name)
      read = fetch(url, ...deploymentInit()).then((response) => {
        if (response.status === 404) throw new Error(`The params file ${url} is gone: the app was deployed again`)
        if (!response.ok) throw new Error(`The params file ${url} answered ${response.status}`)
        return response.json() as Promise<FixedParams>
      })
      reading.set(route.name, read)
      const forget = () => void reading.delete(route.name)
      read.then(buildId === DEV_PARAMS_ID ? forget : undefined, forget)
    }
    return read
  }
}
