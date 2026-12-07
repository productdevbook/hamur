import type { Head, HeadEntry, HeadInput } from "hamur/app"

/** The attribute of the script that carries the server's `useHead` inputs to the browser, keyed by each call's `useId()`. */
export const HEAD_SEED = "data-hamur-qwik-head"

const entries = new WeakMap<Head, Map<string, HeadEntry>>()
const served = new WeakMap<Head, Map<string, HeadInput>>()

/** The entry each `useHead` call pushed into `head`, by its `useId()`. */
export function entriesOf(head: Head): Map<string, HeadEntry> {
  let map = entries.get(head)
  if (!map) entries.set(head, (map = new Map()))
  return map
}

/** On the server: the input `useHead` call `id` last gave, for the page to carry to the browser. */
export function recordServed(head: Head, id: string, input: HeadInput): void {
  let map = served.get(head)
  if (!map) served.set(head, (map = new Map()))
  map.set(id, input)
}

/** The input without what JSON cannot carry: a function `titleTemplate` and a script whose `innerHTML` is a function. */
function carried(input: HeadInput): HeadInput {
  const { titleTemplate, script, ...rest } = input
  return {
    ...rest,
    ...(typeof titleTemplate === "string" ? { titleTemplate } : {}),
    ...(script ? { script: script.filter((item) => typeof item.innerHTML !== "function") } : {}),
  }
}

/** The script that carries the inputs the render's `useHead` calls gave; `""` when there were none. */
export function headSeed(head: Head): string {
  const map = served.get(head)
  if (!map?.size) return ""
  const json = JSON.stringify(Object.fromEntries([...map].map(([id, input]) => [id, carried(input)])))
  return `<script type="application/json" ${HEAD_SEED}>${json.replace(/</g, "\\u003c")}</script>`
}

/**
 * Pushes the server's `useHead` inputs into the browser's `head` under their ids: a resumed component never runs `useHead`
 * again until it renders, and `apply()` removes every tag no entry holds.
 */
export function seedHead(root: Element, head: Head): void {
  const script = root.querySelector(`script[${HEAD_SEED}]`)
  if (!script) return
  script.remove()
  const own = entriesOf(head)
  const inputs = JSON.parse(script.textContent || "{}") as Record<string, HeadInput>
  for (const [id, input] of Object.entries(inputs)) if (!own.has(id)) own.set(id, head.push(input))
}
