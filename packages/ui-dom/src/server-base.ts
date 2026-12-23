/**
 * What a renderer's element classes need to be made and to adopt the server's attributes. The DOM
 * the server renders with is `server-dom`, which only the server loads: a browser bundle of a
 * renderer holds this file and not that one. Where there is no `HTMLElement`, a renderer's elements
 * are made on `ServerElementBase`, which `server-dom` gives that DOM, and listen to nothing.
 */
export const SERVER = typeof HTMLElement === 'undefined'

/** The base of a renderer's element classes on the server. */
export class ServerElementBase {}

/** The base of a renderer's element classes: `HTMLElement`, else, on the server, `ServerElementBase`. */
export const HTMLBase: object = SERVER ? ServerElementBase : HTMLElement

/** The names a part reads as its author's when it binds, which a server leaves to the author. */
export const AUTHOR_LABELS = ['aria-label', 'aria-labelledby'] as const

/** Each element class a renderer made, by its tag, the first one of a tag kept: what the server renders with. */
const definitions = new Map<string, new () => object>()

export function defineServerElement(name: string, element: new () => object) {
  if (!definitions.has(name)) definitions.set(name, element)
}

export const serverElementOf = (name: string) => definitions.get(name)

/**
 * An id a part generates and the attributes that name one: the server's ids are not the ones the
 * browser generates, so the browser writes them when it upgrades.
 */
export const GENERATED_IDS = [
  'id',
  'for',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-activedescendant',
  'aria-owns',
  'aria-errormessage',
]

/**
 * Takes the attributes `target` holds that a part's first write `attrs` would write as written by
 * it, so that they are not written again (`renderAttributes`). On an element `renderFragment` wrote
 * (its `data-slot` there), each of them is the part's whatever its value, but for what the server
 * leaves to the author (labels, the `part`'s options, ids) and the inline style, taken when it is
 * the same: one the browser no longer gives, the part takes away. A wrapped input's `value` is the
 * author's when the part gives none: its default value.
 */
export function adoptAttributes(
  part: Element,
  target: Element,
  attrs: Record<string, string | undefined>,
  written: Map<string, string>,
) {
  const served = target.getAttribute('data-slot') === attrs['data-slot']
  const options = (part.constructor as { observedAttributes?: string[] }).observedAttributes ?? []
  const authored = [...AUTHOR_LABELS, ...options, ...GENERATED_IDS]
  for (const name in attrs) {
    if (name === 'value' && attrs[name] === undefined && target !== part) continue
    const value = target.getAttribute(name)
    if (
      value !== null &&
      (value === attrs[name] || (served && name !== 'style' && !authored.includes(name)))
    )
      written.set(name, value)
  }
}
