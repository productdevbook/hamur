import { noteBuild } from "../app-update.ts"
import { deploymentHeaders, getBuildId, type DataResult, type Fetcher } from "../data.ts"

/** What `_payloads.json` names: the keys a navigation reads from their file, and the keys whose file holds nothing. */
export interface PayloadList {
  paths: Set<string>
  empty: Set<string>
  /** The list did not load or is of another build, so a page it does not name may have a file. */
  unread?: true
}

/** The answer of a payload key the list names empty, which a navigation takes without reading its file. */
export const EMPTY_PAYLOAD: Extract<DataResult, { type: "data" }> = Object.freeze({
  type: "data" as const,
  data: Object.freeze({}),
  state: Object.freeze({}),
  async: Object.freeze({}),
})

const strings = (value: unknown): Set<string> =>
  new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])

/**
 * The paths and empty keys of `_payloads.json`; both empty and `unread` for a failed answer, one that is not JSON, or one of
 * another build, whose build id starts a version check. Never rejects.
 */
export async function fetchPayloadList(
  url: string,
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
): Promise<PayloadList> {
  const none = (): PayloadList => ({ paths: new Set(), empty: new Set(), unread: true })
  try {
    const response = await fetcher(url, { headers: { accept: "application/json", ...deploymentHeaders() } })
    if (!response.ok) return none()
    const body = (await response.json()) as { buildId?: unknown; paths?: unknown; empty?: unknown }
    if (body?.buildId !== getBuildId()) {
      if (typeof body?.buildId === "string") noteBuild(body.buildId)
      return none()
    }
    if (!Array.isArray(body.paths)) return none()
    return { paths: strings(body.paths), empty: strings(body.empty) }
  } catch {
    return none()
  }
}
