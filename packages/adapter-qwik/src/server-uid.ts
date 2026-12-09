/** The `uid` of a server-only component's wrapper: its name and a 64-bit hash of its props text (djb2 and FNV-1a lanes), so a render of the same props in the browser finds the HTML the server wrote. */
export function serverComponentUid(name: string, text: string): string {
  let djb2 = 5381
  let fnv = 0x811c9dc5
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at)
    djb2 = (Math.imul(djb2, 33) ^ code) >>> 0
    fnv = Math.imul(fnv ^ code, 0x01000193) >>> 0
  }
  return `${name}-${djb2.toString(36)}${fnv.toString(36)}`
}
