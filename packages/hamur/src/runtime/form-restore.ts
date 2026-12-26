import { FORM_KEY } from "../app/form.ts"
import { holds, textOf, valueOfControl } from "../app/form-values.ts"

const ATTRIBUTES = String.raw`((?:[^>"']|"[^"]*"|'[^']*')*)`
const TOKEN = new RegExp(
  String.raw`<!--[\s\S]*?(?:-->|$)|<(script|style|template|title|xmp|noscript)\b${ATTRIBUTES}>|<(\/?)([a-zA-Z][\w:-]*)\b${ATTRIBUTES}>`,
  "gi",
)
const SCRIPT_WITH_COMMENT = new RegExp(String.raw`<script\b${ATTRIBUTES}>(?:(?!<\/script\s*>)[\s\S])*?<!--`, "i")
const OPTION = new RegExp(String.raw`<option\b${ATTRIBUTES}>([\s\S]*?)(?=<\/option|<option|<\/select|$)`, "gi")
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
const NOT_RESTORED = new Set(["password", "file", "hidden", "submit", "button", "reset", "image"])

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
}
const decode = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ENTITIES[entity]!)
const ESCAPED: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
  "\0": "",
  "\r": "&#13;",
  "\n": "&#10;",
}
const escape = (text: string) => text.replace(/[&<>"'`\0\r\n]/g, (char) => ESCAPED[char]!)

function attributesOf(source: string): Map<string, string | null> {
  const found = new Map<string, string | null>()
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = match[1]!.toLowerCase()
    if (!found.has(name)) found.set(name, match[2] ?? match[3] ?? match[4] ?? null)
  }
  return found
}

/** The attribute source with ` <extra>` before a closing `/`, if any. */
function withAttribute(source: string, extra: string): string {
  const tail = /(\s*\/)?\s*$/.exec(source)!
  return `${source.slice(0, tail.index)} ${extra}${tail[1] ?? ""}`
}

function restoreInput(source: string, values: unknown): string {
  const attributes = attributesOf(source)
  const name = attributes.get("name")
  if (!name) return source
  const type = (attributes.get("type") ?? "text").toLowerCase()
  if (NOT_RESTORED.has(type)) return source
  const current = valueOfControl(values, decode(name))
  if (current === undefined) return source
  if (type === "checkbox" || type === "radio") {
    if (attributes.has("checked")) return source
    const given = attributes.get("value") ?? "on"
    const matches =
      type === "checkbox" && current === true && !attributes.has("value") ? true : holds(current, decode(given))
    return matches ? withAttribute(source, "checked") : source
  }
  if (attributes.has("value")) return source
  const shown = textOf(Array.isArray(current) ? undefined : current)
  return shown === undefined ? source : withAttribute(source, `value="${escape(shown)}"`)
}

function restoreSelect(open: string, inner: string, values: unknown): string {
  const attributes = attributesOf(open)
  const name = attributes.get("name")
  if (!name || [...inner.matchAll(OPTION)].some((option) => attributesOf(option[1]!).has("selected"))) return inner
  const current = valueOfControl(values, decode(name))
  if (current === undefined) return inner
  let taken = false
  return inner.replace(OPTION, (whole, optionAttributes: string, content: string) => {
    const option = attributesOf(optionAttributes)
    const value = option.has("value")
      ? decode(option.get("value") ?? "")
      : decode(content.replace(/<[^>]*>/g, "").trim())
    if ((taken && !attributes.has("multiple")) || !holds(current, value)) return whole
    taken = true
    const open = `<option${optionAttributes}`
    return `<option${withAttribute(optionAttributes, "selected")}${whole.slice(open.length)}`
  })
}

/** Where the posted form goes: the page's URL and the `_fn` value of a handler's form. */
export interface RestoreTarget {
  url: URL
  fn?: string
}

function postsTo(attributes: Map<string, string | null>, target: RestoreTarget): boolean {
  let url: URL
  try {
    url = new URL(attributes.get("action") ? decode(attributes.get("action")!) : target.url.href, target.url)
  } catch {
    return false
  }
  return url.pathname === target.url.pathname && url.searchParams.get(FORM_KEY) === (target.fn ?? null)
}

/**
 * Puts the posted `values` back into the controls of the `data-hamur-form` forms of `html` that post to the
 * submitted handler, unless the form says `data-hamur-restore="false"`, and only where the control has no value of its
 * own. Text-like inputs get `value`, checkboxes and radios `checked`, textareas their content and select options
 * `selected`; passwords, files and hidden fields are left alone. Comments, attribute values and the content of `script`,
 * `style`, `template`, `title`, `xmp` and `noscript` are never read as tags.
 */
export function restoreFormValues(html: string, values: unknown, target: RestoreTarget): string {
  // After `<!--<script>` a script ends at a later `</script>` than the first, which this scanner does not follow: nothing is restored.
  if (SCRIPT_WITH_COMMENT.test(html)) return html
  let out = ""
  let at = 0
  let active = false
  TOKEN.lastIndex = 0
  for (let match = TOKEN.exec(html); match; match = TOKEN.exec(html)) {
    const [whole, rawName, , closing, tagName, source] = match
    if (rawName !== undefined) {
      const end = new RegExp(String.raw`<\/${rawName}\s*>`, "i").exec(html.slice(TOKEN.lastIndex))
      TOKEN.lastIndex = end ? TOKEN.lastIndex + end.index + end[0].length : html.length
      continue
    }
    if (tagName === undefined) continue
    const name = tagName.toLowerCase()
    if (name === "form") {
      if (closing) {
        active = false
        continue
      }
      const attributes = attributesOf(source!)
      active =
        attributes.has("data-hamur-form") &&
        attributes.get("data-hamur-restore") !== "false" &&
        postsTo(attributes, target)
      continue
    }
    if (!active || closing) continue
    if (name === "input") {
      const next = restoreInput(source!, values)
      if (next === source) continue
      out += `${html.slice(at, match.index)}<${tagName}${next}>`
      at = match.index + whole.length
    } else if (name === "textarea" || name === "select") {
      const start = match.index + whole.length
      const end = new RegExp(String.raw`<\/${name}\s*>`, "i").exec(html.slice(start))
      if (!end) continue
      const content = html.slice(start, start + end.index)
      let next = content
      if (name === "select") next = restoreSelect(source!, content, values)
      else if (content.trim() === "") {
        const control = attributesOf(source!).get("name")
        const shown = control ? textOf(valueOfControl(values, decode(control))) : undefined
        if (shown !== undefined) next = escape(shown)
      }
      TOKEN.lastIndex = start + end.index
      if (next === content) continue
      out += `${html.slice(at, start)}${next}`
      at = start + content.length
    }
  }
  return out + html.slice(at)
}
