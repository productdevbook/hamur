const PATH_COMMENT = /^\s*\/\* [^\n]* \*\/\n/
const TRAILER = /^\s*(?:\/\*# sourceMappingURL=[^*]*\*\/\s*)?$/
const COMPLETE = /^\s*$|(?:[;}]|\*\/)\s*$/
const IGNORED = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]/g

type Inputs = Bun.BuildMetafile["outputs"][string]["inputs"]

function balanced(css: string): boolean {
  let depth = 0
  for (const [char] of css.replace(IGNORED, "").matchAll(/[{}]/g)) {
    depth += char === "{" ? 1 : -1
    if (depth < 0) return false
  }
  return depth === 0
}

/** The text of each stylesheet in the CSS file `text`, whose `inputs` the metafile lists in order; `undefined` when a boundary is not where it says, as with an `@import` of another site, which Bun moves to the top. */
export function cutSheet(text: Uint8Array, inputs: Inputs): Map<string, string> | undefined {
  const decoder = new TextDecoder()
  const pieces = new Map<string, string>()
  let at = 0
  for (const [input, { bytesInOutput }] of Object.entries(inputs)) {
    if (bytesInOutput) {
      const comment = PATH_COMMENT.exec(decoder.decode(text.subarray(at, at + 4096)))
      if (comment) at += Buffer.byteLength(comment[0])
    }
    if (at + bytesInOutput > text.length) return undefined
    const piece = decoder.decode(text.subarray(at, at + bytesInOutput))
    if (/^\s*@(?:import|charset)\b/i.test(piece) || !COMPLETE.test(piece) || !balanced(piece)) return undefined
    pieces.set(input, piece)
    at += bytesInOutput
  }
  return TRAILER.test(decoder.decode(text.subarray(at))) ? pieces : undefined
}
