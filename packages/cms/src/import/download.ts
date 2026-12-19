import { open, rm } from "node:fs/promises"
import { sniffMedia } from "../server/media-type.ts"

export type Send = (url: string, init: RequestInit) => Promise<Response>

export interface Downloaded {
  file: string
  bytes: number
  /** The type its first bytes have, whatever the server said. */
  type: string
}

/** The most a file may hold, how long it may take in all and how many redirects it may go through. */
const BYTES_MAX = 500_000_000
const TIME_MAX = 600_000
const HOPS_MAX = 5
const HEAD = 65_536
const REDIRECTS = new Set([301, 302, 303, 307, 308])

/** What an error says, without the code and the link of one that has them. */
export const reasonOf = (error: unknown): string => {
  const { text } = (error ?? {}) as { text?: unknown }
  return typeof text === "string" ? text : error instanceof Error ? error.message : String(error)
}

/** Writes at most `most` bytes of `response` to `file`; resolves to how many, or to `undefined` when there are more. */
async function writeTo(file: string, response: Response, most: number): Promise<number | undefined> {
  const handle = await open(file, "w")
  let bytes = 0
  try {
    for await (const chunk of response.body ?? []) {
      bytes += chunk.byteLength
      if (bytes > most) return undefined
      for (let at = 0; at < chunk.byteLength;) at += (await handle.write(chunk, at)).bytesWritten
    }
    return bytes
  } finally {
    await handle.close()
  }
}

/**
 * Fetches `url`, an address an export names, into `file`, or says why not. `send` must refuse a host that resolves to an address of this
 * machine or its network, and follow no redirect: each hop is asked of it anew.
 */
export async function download(
  url: string,
  file: string,
  send: Send,
  { bytesMax = BYTES_MAX, timeMax = TIME_MAX }: { bytesMax?: number; timeMax?: number } = {},
): Promise<Downloaded | { problem: string }> {
  const signal = AbortSignal.timeout(timeMax)
  const refused = async (problem: string, response?: Response) => {
    await response?.body?.cancel().catch(() => {})
    await rm(file, { force: true })
    return { problem }
  }
  let target = URL.parse(url)
  try {
    for (let hop = 0; ; hop++) {
      if (!target || !/^https?:$/.test(target.protocol)) return await refused("is no http or https address")
      if (target.username !== "" || target.password !== "") return await refused("has a password in its address")
      target.hash = ""
      const response = await send(target.href, { redirect: "manual", signal, headers: { accept: "*/*" } })
      if (REDIRECTS.has(response.status)) {
        if (hop === HOPS_MAX) return await refused(`redirects more than ${HOPS_MAX} times`, response)
        target = URL.parse(response.headers.get("location") ?? "", target)
        await response.body?.cancel()
        continue
      }
      if (!response.ok) return await refused(`answered ${response.status}`, response)
      const tooLarge = `is larger than ${bytesMax / 1_000_000} MB`
      if (Number(response.headers.get("content-length") ?? 0) > bytesMax) return await refused(tooLarge, response)
      const bytes = await writeTo(file, response, bytesMax)
      if (bytes === undefined) return await refused(tooLarge)
      const claimed = response.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
      const type = sniffMedia(await Bun.file(file).slice(0, HEAD).bytes(), claimed)
      if (type === undefined) return await refused("is no picture, video, audio or PDF by its content")
      return { file, bytes, type }
    }
  } catch (error) {
    return refused(signal.aborted ? `took longer than ${timeMax / 60_000} minutes` : reasonOf(error))
  }
}
