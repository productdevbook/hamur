import { citationPrimitive, citationTags, getCitationText } from '@hamur/ui-dom/citation'
import { definePopup } from '../internals/popup'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText, tagRole } from '../internals/text'

type Props = Record<string, any>
type TextPart = Parameters<typeof getCitationText>[0]

let sequence = 0
const generated = new WeakMap<Element, string>()
const idOf = (host: Element) => {
  let id = generated.get(host)
  if (!id) generated.set(host, (id = `base-ui-citation-${(sequence += 1)}`))
  return id
}

const ARIA = ['id', 'aria-label', 'aria-labelledby'] as const
const written = new WeakMap<Element, Props>()
/** What the author wrote on the control, read before the part writes its own over it. */
function authored(host: Element): Props {
  let found = written.get(host)
  const control = host.firstElementChild
  if (!found && control) {
    found = Object.fromEntries(
      ARIA.map((name) => [
        name,
        control.getAttribute(name) ?? host.getAttribute(name) ?? undefined,
      ]),
    )
    written.set(host, found)
  }
  return found ?? {}
}

const lists = new WeakMap<Element, { written: string; ids: string[] }>()
/** `sources` as the property, else the attribute's ids separated by spaces. */
function sourcesOf(host: Element) {
  const own = (host as Props).sources
  if (own !== undefined) return own as string | string[]
  const written = host.getAttribute('sources') ?? ''
  let list = lists.get(host)
  if (list?.written !== written) {
    lists.set(host, (list = { written, ids: written.split(/\s+/).filter(Boolean) }))
  }
  return list.ids.length === 1 ? list.ids[0] : list.ids
}
const sourceOf = (host: Element) =>
  ((host as Props).source ?? host.getAttribute('source') ?? undefined) as string | undefined
const referenceOf = (host: Element) => {
  const own = (host as Props).reference ?? host.getAttribute('reference')
  return own == null ? undefined : Number(own)
}
const entrySource = (host: Element) => {
  const item = host.closest('hamur-citation-list-item')
  if (!item) {
    throw new Error(
      'Base UI: <hamur-citation-back-link> must be placed within <hamur-citation-list-item>.',
    )
  }
  return sourceOf(item)
}

const text = (part: TextPart, props: (host: HTMLElement) => Props = () => ({})) =>
  fallbackText((view, host) => getCitationText(part, view.state, view.options, props(host)))

/** A part's default text under its own options. */
const withText = (
  part: TextPart,
  options: (host: HTMLElement) => Props,
  props?: (host: HTMLElement) => Props,
): PartHooks => ({ ...text(part, props), rebind: true, options })

const marker = (host: HTMLElement) => {
  const own = authored(host)
  return { ...own, key: own.id ?? idOf(host) }
}
const keyed = (host: HTMLElement) => ({ key: idOf(host) })

const trigger = withText(
  'trigger',
  (host) => ({ ...marker(host), sources: sourcesOf(host) }),
  (host) => ({ sources: sourcesOf(host) }),
)
const triggerText = trigger.bind!

/**
 * Numbered sources in running text, with one popup and a source list: `<hamur-citation>` and its
 * parts. A Trigger wraps your `<button type="button">`, a NoteRef, the ListLink and a BackLink
 * your `<a>`.
 */
export const Citation: Elements<typeof citationPrimitive, typeof citationTags> = definePopup(
  citationPrimitive,
  citationTags,
  {
    parts: {
      root: { options: (host) => ({ baseId: idOf(host) }) },
      trigger: {
        ...trigger,
        // An attribute that is no descriptor's is not observed by the element.
        bind(element, instance, part) {
          const stop = triggerText(element, instance, part)
          const observer = new MutationObserver(part.refresh)
          observer.observe(part.host, { attributeFilter: ['sources'] })
          return () => {
            observer.disconnect()
            stop?.()
          }
        },
      },
      noteRef: withText('noteRef', marker, (host) => ({ source: sourceOf(host) })),
      title: text('title'),
      page: { options: keyed },
      previous: { options: authored },
      next: { options: authored },
      listLink: text('listLink'),
      list: tagRole('list'),
      listItem: { ...tagRole('listitem'), options: keyed },
      backLink: withText(
        'backLink',
        (host) => ({ ...authored(host), ...keyed(host), source: entrySource(host) }),
        (host) => ({ source: entrySource(host), reference: referenceOf(host) }),
      ),
    },
  },
)
