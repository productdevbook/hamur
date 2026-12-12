import { AUTHOR_LABELS } from '@hamur/ui-dom/server-base'
import { writtenOf } from './primitive'
import type { PartHooks } from './primitive'

const authored = new WeakMap<Element, Map<string, string | null>>()

/**
 * A part's own `aria-label` and `aria-labelledby` as the author wrote them on its element: a value
 * the part wrote itself (a slide's "1 of 5") is not read back as its author's name.
 */
export function authorLabels(host: Element) {
  const written = writtenOf(host)
  let own = authored.get(host)
  const first = !own
  if (!own) authored.set(host, (own = new Map()))
  const out: Record<string, string | undefined> = {}
  for (const name of AUTHOR_LABELS) {
    const value = host.getAttribute(name)
    if (first || written?.get(name) !== value) own.set(name, value)
    out[name] = own.get(name) ?? undefined
  }
  return out
}

/**
 * A button whose name the part writes (a Toggle's "Show password") unless its author names it: the
 * author's `aria-labelledby` is the slot prop, and the author's `aria-label` and `tabindex` replace
 * the part's, as an app's props win in the five. It is a `type="button"` unless the author wrote one.
 */
export const authorNamed: PartHooks = {
  options(host) {
    const control = host.firstElementChild
    // As the author's: a part that turns absent mid-click would leave a submit button behind.
    if (control?.localName === 'button' && !control.hasAttribute('type'))
      control.setAttribute('type', 'button')
    const labelledBy = authorLabels(control ?? host)['aria-labelledby']
    return labelledBy ? { 'aria-labelledby': labelledBy } : {}
  },
  attrs(attrs, _, target) {
    const label = authorLabels(target)['aria-label']
    const tabIndex = authorTabIndex(target)
    return {
      ...attrs,
      ...(label && { 'aria-label': label }),
      ...(tabIndex !== null && { tabindex: tabIndex }),
    }
  },
}

const tabIndexes = new WeakMap<Element, string | null>()

/** The `tabindex` the author wrote on `host`, as `authorLabels` reads a label. */
function authorTabIndex(host: Element) {
  const value = host.getAttribute('tabindex')
  if (!tabIndexes.has(host) || writtenOf(host)?.get('tabindex') !== value)
    tabIndexes.set(host, value)
  return tabIndexes.get(host)!
}
