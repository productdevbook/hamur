/** One step of an XML document, in the order it is written. */
export type XmlEvent =
  | { type: "open"; name: string; attributes: ReadonlyMap<string, string> }
  | { type: "text"; text: string }
  | { type: "close"; name: string }

/** How deep elements nest, and the characters of one tag. */
const DEPTH_MAX = 64
const TAG_MAX = 65_536
/** The control characters and the two code points that no XML document may hold, written or referred to. */
const FORBIDDEN = /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g
const REFERENCE = /&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(lt|gt|amp|quot|apos));/gi
const ATTRIBUTE = /\s+([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y
const PREDEFINED: Readonly<Record<string, string>> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }
/** The longest reference, which a chunk may end in. */
const REFERENCE_MAX = 10

const characterOf = (code: number): string =>
  code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "" : String.fromCodePoint(code).replace(FORBIDDEN, "")

/** Any other name stays as it is written: only a document type declares it, and a file with one is refused. */
const unescaped = (text: string): string =>
  text.includes("&")
    ? text.replace(REFERENCE, (whole, hex?: string, decimal?: string, name?: string) =>
        hex !== undefined
          ? characterOf(Number.parseInt(hex, 16))
          : decimal !== undefined
            ? characterOf(Number(decimal))
            : (PREDEFINED[name!] ?? whole),
      )
    : text

function attributesOf(text: string): Map<string, string> {
  const attributes = new Map<string, string>()
  ATTRIBUTE.lastIndex = 0
  for (let match = ATTRIBUTE.exec(text); match; match = ATTRIBUTE.exec(text))
    attributes.set(match[1]!, unescaped(match[2] ?? match[3] ?? ""))
  return attributes
}

/** Where the text of `buffer` ends that the next chunk cannot change: before a reference it may complete. */
function textEnd(buffer: string, from: number): number {
  const at = buffer.lastIndexOf("&")
  return at >= from && buffer.length - at < REFERENCE_MAX && !buffer.includes(";", at) ? at : buffer.length
}

/** The `>` of the tag that starts at `at`, outside the quotes of its attributes; -1 when it is not there yet. */
function tagEnd(buffer: string, at: number): number {
  let quote = ""
  for (let index = at + 1; index < buffer.length; index++) {
    const character = buffer[index]!
    if (quote !== "") {
      if (character === quote) quote = ""
    } else if (character === '"' || character === "'") quote = character
    else if (character === ">") return index
  }
  return -1
}

/**
 * The events of an XML document, a list for each chunk, so a file larger than the memory is read as well. It knows the five predefined
 * entities and numeric references only: a document type declaration is refused, so no file names an external entity or one that expands.
 * `fail` makes the error of a problem.
 */
export async function* xmlEvents(
  chunks: AsyncIterable<Uint8Array>,
  fail: (problem: string) => Error,
): AsyncGenerator<XmlEvent[]> {
  const decoder = new TextDecoder()
  const open: string[] = []
  let mode: "markup" | "cdata" | "comment" = "markup"
  let buffer = ""
  let hasRoot = false

  const read = (isLast: boolean): XmlEvent[] => {
    const events: XmlEvent[] = []
    const add = (text: string) => {
      if (text === "") return
      if (open.length) events.push({ type: "text", text })
      else if (text.trim() !== "") throw fail("is not an XML file: it has text outside its elements")
    }
    const tag = (text: string) => {
      if (text.startsWith("/")) {
        const name = text.slice(1).trim()
        if (open.pop() !== name) throw fail(`is not well-formed XML: </${name}> ends an element that is not open`)
        return void events.push({ type: "close", name })
      }
      const name = /^[^\s/>]+/.exec(text)?.[0]
      if (name === undefined) throw fail("is not well-formed XML: a tag has no name")
      if (!open.length && hasRoot) throw fail("is not well-formed XML: it has a second root element")
      if (open.length === DEPTH_MAX) throw fail(`nests elements deeper than ${DEPTH_MAX}`)
      hasRoot = true
      events.push({ type: "open", name, attributes: attributesOf(text.slice(name.length)) })
      if (text.endsWith("/")) events.push({ type: "close", name })
      else open.push(name)
    }
    let at = 0
    for (;;) {
      if (mode !== "markup") {
        const found = buffer.indexOf(mode === "cdata" ? "]]>" : "-->", at)
        const end = found === -1 ? Math.max(at, buffer.length - 2) : found
        if (mode === "cdata") add(buffer.slice(at, end))
        at = end
        if (found === -1) break
        at += 3
        mode = "markup"
        continue
      }
      const next = buffer.indexOf("<", at)
      const end = next === -1 ? (isLast ? buffer.length : textEnd(buffer, at)) : next
      add(unescaped(buffer.slice(at, end)))
      at = end
      if (next === -1) break
      if (buffer.startsWith("<!--", at)) {
        mode = "comment"
        at += 4
        continue
      }
      if (buffer.startsWith("<![CDATA[", at)) {
        mode = "cdata"
        at += 9
        continue
      }
      if (!isLast && buffer.length - at < 9) break
      if (buffer.startsWith("<!", at))
        throw fail(
          "has a document type declaration, which an export has not; it is not read, since it can name other files",
        )
      const isInstruction = buffer.startsWith("<?", at)
      const last = isInstruction ? buffer.indexOf("?>", at) : tagEnd(buffer, at)
      if ((last === -1 ? buffer.length : last) - at > TAG_MAX) throw fail(`has a tag longer than ${TAG_MAX} characters`)
      if (last === -1) {
        if (isLast) throw fail("ends inside a tag; the file is cut off")
        break
      }
      const text = buffer.slice(at + 1, last)
      at = last + (isInstruction ? 2 : 1)
      if (!isInstruction) tag(text)
      else {
        const encoding = /^\?xml\s[^?]*?encoding\s*=\s*["']([^"']*)["']/.exec(text)?.[1]
        if (encoding !== undefined && !/^(?:utf-?8|us-ascii)$/i.test(encoding))
          throw fail(`is written in ${encoding}; save it as UTF-8 first`)
      }
    }
    buffer = buffer.slice(at)
    return events
  }

  for await (const chunk of chunks) {
    buffer += decoder.decode(chunk, { stream: true }).replace(FORBIDDEN, "")
    yield read(false)
  }
  buffer += decoder.decode()
  yield read(true)
  if (!hasRoot) throw fail("is not an XML file")
  if (open.length) throw fail(`ends inside <${open.at(-1)}>; the file is cut off`)
}
