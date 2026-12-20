import { open, rm } from "node:fs/promises"
import { sniffMedia } from "../server/media-type.ts"

/** Why a file of another type is left out. */
export const NO_MEDIA = "is no picture, video, audio or PDF by its content"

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
/** Answers that may be others a moment later, how often a request is tried, and the longest wait between two. */
const BUSY = new Set([429, 502, 503, 504])
const TRIES = 4
const WAIT_MAX = 60_000

/** Whether an error is of the line and not a refusal, such as that of a private address, which has a code and stays one. */
const isOfTheLine = (error: unknown) => typeof (error as { text?: unknown } | undefined)?.text !== "string"

/** What an error says, without the code and the link of one that has them. */
export const reasonOf = (error: unknown): string => {
  const { text } = (error ?? {}) as { text?: unknown }
  return typeof text === "string" ? text : error instanceof Error ? error.message : String(error)
}

/** Writes at most `most` bytes of `chunks` to `file`; resolves to how many, or to `undefined` when there are more. */
export async function writeTo(
  file: string,
  chunks: AsyncIterable<Uint8Array> | Iterable<Uint8Array>,
  most: number,
): Promise<number | undefined> {
  const handle = await open(file, "w")
  let bytes = 0
  try {
    for await (const chunk of chunks) {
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
  {
    bytesMax = BYTES_MAX,
    timeMax = TIME_MAX,
    wait = Bun.sleep,
  }: { bytesMax?: number; timeMax?: number; wait?: (ms: number) => Promise<unknown> } = {},
): Promise<Downloaded | { problem: string }> {
  const signal = AbortSignal.timeout(timeMax)
  const end = Date.now() + timeMax
  /** `send`, again while the old site is busy or the line fails; all tries share `timeMax`. */
  const ask = async (address: string): Promise<Response> => {
    for (let attempt = 1; ; attempt++) {
      let asked = Number.NaN
      try {
        const response = await send(address, { redirect: "manual", signal, headers: { accept: "*/*" } })
        if (!BUSY.has(response.status) || attempt === TRIES) return response
        asked = Number(response.headers.get("retry-after") ?? Number.NaN) * 1000
        await response.body?.cancel()
      } catch (error) {
        if (attempt === TRIES || signal.aborted || !isOfTheLine(error)) throw error
      }
      await wait(Math.max(0, Math.min(asked > 0 ? asked : 500 * 2 ** (attempt - 1), WAIT_MAX, end - Date.now())))
    }
  }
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
      const response = await ask(target.href)
      if (REDIRECTS.has(response.status)) {
        if (hop === HOPS_MAX) return await refused(`redirects more than ${HOPS_MAX} times`, response)
        target = URL.parse(response.headers.get("location") ?? "", target)
        await response.body?.cancel()
        continue
      }
      if (!response.ok) return await refused(`answered ${response.status}`, response)
      const tooLarge = `is larger than ${bytesMax / 1_000_000} MB`
      if (Number(response.headers.get("content-length") ?? 0) > bytesMax) return await refused(tooLarge, response)
      const bytes = await writeTo(file, response.body ?? [], bytesMax)
      if (bytes === undefined) return await refused(tooLarge)
      const claimed = response.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
      const type = sniffMedia(await Bun.file(file).slice(0, HEAD).bytes(), claimed)
      if (type === undefined) return await refused(NO_MEDIA)
      return { file, bytes, type }
    }
  } catch (error) {
    return refused(signal.aborted ? `took longer than ${timeMax / 60_000} minutes` : reasonOf(error))
  }
}
