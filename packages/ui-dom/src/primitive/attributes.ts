import type { AttrRef, Primitive, SlotRecord } from '@hamur/ui-core/primitive/index'

const refTargets = new WeakMap<Primitive, Set<string>>()
const capabilitySlotSets = new WeakMap<Primitive, Set<string>>()

/** The slots another slot's `ref` entry names: the parts that take an `id`. */
export function targetsOf(primitive: Primitive) {
  let targets = refTargets.get(primitive)
  if (!targets) {
    targets = new Set<string>()
    for (const slot of Object.values<SlotRecord>(primitive.slots)) {
      for (const entry of Object.values(slot.attrs)) {
        if (typeof entry === 'object' && entry !== null && '~ref' in entry) {
          for (const target of (entry as AttrRef)['~refs'] ?? [entry['~ref'] as string]) {
            targets.add(target)
          }
        }
      }
    }
    refTargets.set(primitive, targets)
  }
  return targets
}

/** The slots a capability adds and the renderer renders (the hidden inputs): never animated. */
export function capabilitySlots(primitive: Primitive) {
  let slots = capabilitySlotSets.get(primitive)
  if (!slots) {
    slots = new Set<string>()
    for (const capability of Object.values(primitive.capabilities)) {
      for (const name of (capability.slots as string[] | undefined) ?? []) slots.add(name)
    }
    capabilitySlotSets.set(primitive, slots)
  }
  return slots
}

/** The ids of several lists as one `aria-describedby` value, or nothing. */
export const joinIds = (...lists: (string | undefined)[]) =>
  [...new Set(lists.flatMap((list) => list?.split(' ') ?? []).filter(Boolean))].join(' ') ||
  undefined

/**
 * The attributes the consumer wrote statically that win over the part's own: `forget` runs for the
 * ones removed (the directive's selector, and the names of an input, unless hydrating a bound one).
 */
export function readAuthoredAttributes(
  element: Element,
  names: readonly string[],
  selectors: readonly string[],
  own: ReadonlySet<string>,
  bound: readonly string[],
  hydrating: boolean,
  forget: (name: string) => void,
) {
  const authored: Record<string, string> = {}
  for (const name of names) {
    if (selectors.includes(name) || (own.has(name) && (!bound.includes(name) || !hydrating))) {
      element.removeAttribute(name)
      forget(name)
    } else if (
      bound.includes(name) &&
      !own.has(name) &&
      name !== 'class' &&
      name !== 'style' &&
      !name.startsWith('ng-')
    ) {
      authored[name] = element.getAttribute(name) ?? ''
    }
  }
  return authored
}

/** On the element, not in a weak table: a table keeps an entry for each element until a full collection. */
const PEERS = Symbol('hamur.peers')
type Peered = Element & { [PEERS]?: number }

/**
 * An owned attribute the author also bound (`[attr.tabindex]="n"`): the renderer writes the
 * template's binding before the part's, so the part finds it in the DOM when it runs. A value that
 * is not the one it returned last time is the author's; the author's wins, as a static attribute
 * does, and `aria-describedby` joins both. `isBound` and `mark` are the renderer's record of the
 * names it expects bound while hydrating.
 */
export function createBoundAttributes(
  element: HTMLElement,
  hydrating: () => boolean,
  isBound: (name: string) => boolean,
  mark: (name: string) => void,
) {
  const written = new Map<string, string | undefined>()
  const bound = new Map<string, string>()
  const peered: Peered = element
  peered[PEERS] = (peered[PEERS] ?? 0) + 1
  return (name: string, own: string | undefined) => {
    const dom = element.getAttribute(name)
    if (!written.has(name)) {
      if (dom !== null && dom !== own && (!hydrating() || isBound(name))) {
        bound.set(name, dom)
        if (!isBound(name)) mark(name)
      } else if (dom !== null && own === undefined && peered[PEERS]! > 1) {
        // Another part on the element wrote it: the server's stays while hydrating.
        bound.set(name, dom)
      }
    } else if (dom === null) {
      if (written.get(name) !== undefined) bound.delete(name)
    } else if (
      dom !== written.get(name) &&
      dom !== 'until-found' &&
      (dom !== '' || written.get(name) !== undefined)
    ) {
      bound.set(name, dom)
    }
    const author = bound.get(name)
    const value =
      author === undefined ? own : name === 'aria-describedby' ? joinIds(author, own) : author
    written.set(name, value)
    return value
  }
}

/**
 * Writes an element's attributes from `attrs` and removes the ones it wrote before that are gone
 * (`written` is its record). A `style` is written a property at a time, so a property something
 * else changed on the element (an invalid field's hand-grown input) is not written again.
 */
export function writeAttributes(
  element: HTMLElement,
  attrs: Record<string, string | undefined>,
  written: Map<string, string>,
) {
  for (const name of written.keys()) {
    if (attrs[name] === undefined) {
      if (name === 'style') {
        for (const property of styleNames(written.get(name))) element.style.removeProperty(property)
      } else element.removeAttribute(name)
      written.delete(name)
    }
  }
  for (const name in attrs) {
    const value = attrs[name]
    if (value === undefined || written.get(name) === value) continue
    if (name === 'style') writeStyle(element, written.get(name), value)
    else element.setAttribute(name, value)
    written.set(name, value)
  }
  const input = element as HTMLInputElement
  if (input.type === 'checkbox' || input.type === 'radio')
    input.checked = attrs.checked !== undefined
}

const styleNames = (text: string | undefined) =>
  (text ?? '')
    .split(';')
    .map((entry) => entry.slice(0, entry.indexOf(':')).trim())
    .filter(Boolean)

function writeStyle(element: HTMLElement, before: string | undefined, text: string) {
  const entries = new Map(
    text
      .split(';')
      .filter((entry) => entry.includes(':'))
      .map((entry) => [
        entry.slice(0, entry.indexOf(':')).trim(),
        entry.slice(entry.indexOf(':') + 1).trim(),
      ]),
  )
  for (const property of styleNames(before)) {
    if (!entries.has(property)) element.style.removeProperty(property)
  }
  const previous = new Map(
    (before ?? '')
      .split(';')
      .filter((entry) => entry.includes(':'))
      .map((entry) => [
        entry.slice(0, entry.indexOf(':')).trim(),
        entry.slice(entry.indexOf(':') + 1).trim(),
      ]),
  )
  for (const [property, value] of entries) {
    if (previous.get(property) !== value) element.style.setProperty(property, value)
  }
}

/** Writes the value a part shows as the text control's `value` when it differs (React's controlled input). */
export function writeShownValue(element: HTMLInputElement | undefined, shown: unknown) {
  if (element && shown !== undefined && element.value !== String(shown))
    element.value = String(shown)
}

/**
 * An event as another type (the bubbling `focusin` as the `focus` a part handles); `prevented`
 * holds the events whose `preventDefault()` was called, which a non-cancelable one still counts as
 * prevented, as React's synthetic event did.
 */
export const retype = (event: Event, type: string, prevented?: WeakSet<Event>) =>
  new Proxy(event, {
    get(target, key) {
      if (key === 'defaultPrevented') return prevented?.has(target) || target.defaultPrevented
      const value = key === 'type' ? type : Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })

/** What a part added to its element: its class names and its style entries. */
export interface AddedStyle {
  classes: string[]
  styles: Record<string, string>
}

/**
 * Registers a part with the server's record of it (`ssr.registerPart`, given its applied props) and gives
 * the style it adds, seeded with the names the server's part wrote: they are the part's, not the
 * consumer's, whatever a script made of their values since. The `styles` of the applied props then
 * answer the names written, so the server can record them.
 */
export function registerAddedStyle<E, T, A extends { styles: Map<string, string> }>(
  ssr: { registerPart(element: E, applied: A): T },
  element: E,
  create: () => A,
) {
  const applied = create()
  const template = ssr.registerPart(element, applied)
  const added: AddedStyle = {
    classes: [],
    styles: Object.fromEntries([...applied.styles.keys()].map((name) => [name, ''])),
  }
  Object.defineProperty(applied, 'styles', {
    get: () => new Map(Object.keys(added.styles).map((name) => [name, ''])),
    set() {},
    configurable: true,
  })
  return { template, added }
}

/**
 * Takes out of `own` (the part's style entries) what the consumer wrote statically on the element
 * and `override` does not set: it stays, as the consumer wrote it. `authored` remembers the first
 * answer for each name.
 */
export function keepAuthoredStyles(
  element: HTMLElement,
  own: Record<string, string>,
  override: object,
  authored: Map<string, boolean>,
  added: AddedStyle,
) {
  for (const name of Object.keys(own)) {
    if (!authored.has(name)) {
      authored.set(name, !(name in added.styles) && element.style.getPropertyValue(name) !== '')
    }
    if (authored.get(name) && !(name in override)) delete own[name]
  }
}

/** Writes the class names and the style entries, removing what the last call added and these do not hold. */
export function writeClassAndStyle(
  element: HTMLElement,
  added: AddedStyle,
  classes: string[],
  style: Record<string, string>,
) {
  for (const name of added.classes) {
    if (!classes.includes(name)) element.classList.remove(name)
  }
  if (classes.length) element.classList.add(...classes)
  for (const name in added.styles) if (style[name] == null) element.style.removeProperty(name)
  for (const [name, value] of Object.entries(style)) {
    if (added.styles[name] !== value) element.style.setProperty(name, value)
  }
  added.classes = classes
  added.styles = style
}

/** An element whose `input` reports every edit: a `<textarea>`, or an `<input>` that holds text. */
export const isTextControl = (element: Element) =>
  element.localName === 'textarea' ||
  (element.localName === 'input' &&
    !/^(?:checkbox|radio|file|range|color)$/.test((element as HTMLInputElement).type))

// HTML parsing consumes the first line break after a textarea start tag.
export const textareaContent = <T>(value: T) =>
  typeof value === 'string' && /^[\r\n]/.test(value) ? '\n' + value : value
