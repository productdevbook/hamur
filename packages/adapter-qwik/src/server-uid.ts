/** The `uid` of a server-only component's wrapper: its name and a hash of its props text, so a render of the same props in the browser finds the HTML the server wrote. */
export function serverComponentUid(name: string, text: string): string {
  let hash = 5381
  for (let at = 0; at < text.length; at++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(at)) >>> 0
  return `${name}-${hash.toString(36)}`
}
