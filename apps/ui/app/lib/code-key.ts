/** A key for one block: its language and a hash of its text, so the payload does not carry the code twice. */
export function codeKey(code: string, lang: string) {
  let a = 0x811c9dc5
  let b = 0x9e3779b9
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b + c, 0x85ebca6b) ^ (b >>> 13)
  }
  return `${lang}:${code.length}:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}
