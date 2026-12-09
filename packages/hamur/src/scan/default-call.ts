import { closing, findCalls, mask, members } from "../build/source-scan.ts"

const KEY = /^\s*(?:async\s+(?=[\w$"'[]))?(?:([\w$]+)|(["'])\s*\2|\[\s*(["'`])\s*\3\s*\])\s*(?=[:(<,]|$)/

/** The written key of a member of an object literal and the offset after it; `undefined` for a spread, a key with an escape, and one the code computes. */
export function memberKey(
  code: string,
  masked: string,
  part: { start: number; end: number },
): { name: string; after: number } | undefined {
  const key = KEY.exec(masked.slice(part.start, part.end))
  if (!key) return undefined
  const after = part.start + key[0].length
  if (key[1] !== undefined) return { name: key[1], after }
  const quote = key[2] ?? key[3]!
  const from = masked.indexOf(quote, part.start) + 1
  const name = code.slice(from, masked.indexOf(quote, from))
  return name.includes("\\") ? undefined : { name, after }
}

/** The object literal `export default <callee>({ … })` of a file as `{ masked, open, close }`, or `undefined` when the default export is anything else. */
export function defaultCall(
  code: string,
  callee: string,
  jsx: boolean,
): { masked: string; open: number; close: number } | undefined {
  const masked = mask(code, { jsx })
  const defaulted = /(?<![\w$.])export\s+default\s+/.exec(masked)
  const call =
    defaulted && findCalls(masked, [callee]).find((found) => found.start === defaulted.index + defaulted[0].length)
  if (!call) return undefined
  const at = masked.slice(call.open + 1, call.close).search(/\S/)
  const open = call.open + 1 + at
  const close = at === -1 || masked[open] !== "{" ? -1 : closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close))) return undefined
  return { masked, open, close }
}

/** The keys written in the object literal of `export default <callee>({ … })`, `"..."` for a member without a key `memberKey` reads; `undefined` as `defaultCall`. */
export function defaultCallKeys(code: string, callee: string, jsx: boolean): string[] | undefined {
  const object = defaultCall(code, callee, jsx)
  return (
    object &&
    members(object.masked, object.open, object.close).map((part) => memberKey(code, object.masked, part)?.name ?? "...")
  )
}
