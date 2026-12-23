import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { createFieldBoundary } from '@hamur/ui-dom/field-boundary'
import { searchFieldPrimitive, searchFieldTags } from '@hamur/ui-dom/search-field'
import {
  searchHighlightCountText,
  searchHighlightPrimitive,
  searchHighlightSearch,
  searchHighlightTags,
} from '@hamur/ui-dom/search-highlight'
import '../search-field/index'
import { addStatus } from '../internals/commit'
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { FIELD, FIELDSET, FORM, LABELABLE, provide } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { attach, defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText } from '../internals/text'

/** The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it. */
function provideBoundary(host: Element) {
  const boundary = createFieldBoundary()
  const stops = [
    [FIELD, boundary.field],
    [LABELABLE, boundary.labelable],
    [FORM, boundary.form],
    [FIELDSET, { disabled: boundary.fieldsetDisabled }],
  ].map(([key, value]) => provide(host, key as string, { value, subscribe: () => () => {} }))
  return () => {
    for (const stop of stops) stop()
  }
}

const root: Elements<typeof searchHighlightPrimitive, typeof searchHighlightTags> = defineParts(
  searchHighlightPrimitive,
  searchHighlightTags,
  {
    parts: {
      root: {
        options: (host) => changeEvents(host, ['count']),
        bind(_, instance, { host }) {
          const stops = [
            provideInstance(host, instance),
            addStatus(host, `${ELEMENT_PREFIX}-search-highlight-status`, 'append'),
          ]
          return () => {
            for (const stop of stops) stop()
          }
        },
      },
      count: fallbackText(({ state, options }) => searchHighlightCountText(state, options) || null),
      previous: authorNamed,
      next: authorNamed,
    },
  },
)

const FIELD_PARTS = ['clear', 'icon'].map((slot) => `${ELEMENT_PREFIX}-search-field-${slot}`).join()

// A Search Field Root of its own element name, whose value is the owner's query.
const search = defineParts(
  searchFieldPrimitive,
  { root: searchFieldTags.root },
  {
    names: {
      root: `${ELEMENT_PREFIX}-search-highlight-search`,
      parts: `${ELEMENT_PREFIX}-search-highlight-search`,
    },
    parts: {
      root: {
        options(host) {
          const owner = instanceOf(host, 'search-highlight')
          return owner ? getBoundOptions(owner, searchHighlightSearch) : {}
        },
        bind(_, instance, { host, refresh }) {
          let stopQuery: (() => void) | undefined
          const follow = () => {
            stopQuery?.()
            stopQuery = instanceOf(host, 'search-highlight')?.watch((tracker) => {
              void (instanceOf(host, 'search-highlight')!.view(tracker).state as { query: string })
                .query
              refresh()
            })
          }
          follow()
          const stops = [
            provideBoundary(host),
            provideInstance(host, instance),
            followInstance(host, 'search-highlight', () => {
              follow()
              refresh()
            }),
          ]
          // Search Field's parts upgrade first when the page imports it first: they found no Root.
          for (const part of host.querySelectorAll(FIELD_PARTS)) attach(part)
          return () => {
            stopQuery?.()
            for (const stop of stops) stop()
          }
        },
      },
    },
  },
)

/**
 * Finds a text in the content and moves between its matches: `<hamur-search-highlight>` around a
 * `<hamur-search-highlight-search>` (your search field's parts),
 * `<hamur-search-highlight-content>`, `<hamur-search-highlight-count>`,
 * `<hamur-search-highlight-previous>` and `<hamur-search-highlight-next>` (your `<button>`). Its
 * status region is its last child.
 */
export const SearchHighlight = {
  Root: root.Root,
  Search: search.Root,
  Content: root.Content,
  Count: root.Count,
  Previous: root.Previous,
  Next: root.Next,
}
