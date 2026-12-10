import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  BREADCRUMB_SEPARATOR_IN_ITEM_WARNING,
  getBreadcrumbCollapseWarning,
  getBreadcrumbEntries,
  getBreadcrumbLabels,
} from '@hamur/ui-core'
import type { BreadcrumbCollapseOptions, BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'

const breadcrumbOptions = /* @__PURE__ */ defineOptions({
  labels: /* @__PURE__ */ opt.value<Partial<BreadcrumbLabels>>({
    doc: 'The texts of the breadcrumb: `root`, the landmark\'s name when it has no `aria-label` or\n`aria-labelledby` ("Breadcrumb"), and `ellipsis`, the name `Breadcrumb.Collection` gives the\ntrigger around the hidden levels, with `{count}` replaced ("Show hidden levels").',
  }),
})

type BreadcrumbOptions = ResolvedOptions<typeof breadcrumbOptions>

/** The children a Separator renders when it is given none. */
export const BREADCRUMB_SEPARATOR_TEXT = '/'
/** The children an Ellipsis renders when it is given none. */
export const BREADCRUMB_ELLIPSIS_TEXT = '…'

const labelsCache = new WeakMap<object, BreadcrumbLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getBreadcrumbLabels(undefined)

/** The labels of the options, one object per `labels` value. */
export function getBreadcrumbOptionLabels(options: { labels?: Partial<BreadcrumbLabels> }) {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let resolved = labelsCache.get(labels)
  if (!resolved) labelsCache.set(labels, (resolved = getBreadcrumbLabels(labels)))
  return resolved
}

/** The entries a Collection renders, with the Root's labels. */
export function getBreadcrumbCollectionEntries<Item>(
  options: { labels?: Partial<BreadcrumbLabels> },
  items: readonly Item[],
  collapse: BreadcrumbCollapseOptions,
): BreadcrumbEntry<Item>[] {
  return getBreadcrumbEntries(
    items,
    {
      maxItems: collapse.maxItems,
      itemsBeforeCollapse: collapse.itemsBeforeCollapse ?? 1,
      itemsAfterCollapse: collapse.itemsAfterCollapse ?? 1,
    },
    getBreadcrumbOptionLabels(options),
  )
}

/** Warns (development only, once) when a Collection's kept levels already reach `maxItems`. */
export function warnBreadcrumbCollapse(collapse: BreadcrumbCollapseOptions) {
  if (process.env.NODE_ENV === 'production') return
  const message = getBreadcrumbCollapseWarning(collapse)
  if (message) warn(message)
}

const items = new WeakMap<object, Set<Element>>()

export interface BreadcrumbApi {
  /** An Item's element (its `bind`); returns the detach. */
  attachItem(element: Element): () => void
  /** A Separator's element (its `bind`): warns, once bound parts settled, when it is an `li` in an Item. */
  checkSeparator(element: Element): () => void
}

export interface BreadcrumbLabelledProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

/**
 * Breadcrumb as a primitive (01 · The primitive): the Root is the navigation landmark named by
 * `labels.root` unless given `aria-label` or `aria-labelledby`, the List and the Items are the
 * `ol` and its `li`s, a Link is the current page while `active`, the Page is the current page as
 * text, and the Separator and the Ellipsis are hidden from assistive technology. A Separator
 * rendered as an `li` inside an Item warns in development.
 */
export const breadcrumbPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'breadcrumb',
  options: breadcrumbOptions,
  api: (context): BreadcrumbApi => {
    const { instance } = context
    let bound = items.get(instance)
    if (!bound) items.set(instance, (bound = new Set()))
    const set = bound
    return {
      attachItem(element) {
        set.add(element)
        return () => set.delete(element)
      },
      checkSeparator(element) {
        if (process.env.NODE_ENV === 'production') return () => {}
        let live = true
        queueMicrotask(() => {
          if (!live || element.tagName !== 'LI') return
          for (const item of set) {
            if (item !== element && contains(item, element)) {
              warn(BREADCRUMB_SEPARATOR_IN_ITEM_WARNING)
              return
            }
          }
        })
        return () => {
          live = false
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (_, options: BreadcrumbOptions, props: BreadcrumbLabelledProps) =>
          props['aria-label'] ??
          (props['aria-labelledby'] != null ? undefined : getBreadcrumbOptionLabels(options).root),
        'aria-labelledby': (_, __, props: BreadcrumbLabelledProps) => props['aria-labelledby'],
      },
    }),
    list: slot({}),
    item: slot({ bind: (el, part) => part.api.attachItem(el) }),
    link: slot({
      props: {
        active: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the link is the current page: it gets `aria-current="page"` and keeps its `href`. An\n`aria-current` given to the link wins.',
        }),
      },
      attrs: {
        'aria-current': (_, __, props) => (props.active ? 'page' : undefined),
        'data-active': (_, __, props) => (props.active ? '' : undefined),
      },
      state: (_, __, props) => ({ active: Boolean(props.active) }),
    }),
    page: slot({ attrs: { 'aria-current': 'page' } }),
    separator: slot({
      attrs: { 'aria-hidden': 'true' },
      bind: (el, part) => part.api.checkSeparator(el),
    }),
    ellipsis: slot({ attrs: { 'aria-hidden': 'true' } }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const breadcrumbTags = {
  root: 'nav',
  list: 'ol',
  item: 'li',
  link: 'a',
  page: 'span',
  separator: 'li',
  ellipsis: 'span',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const breadcrumbSamples = {
  labels: [undefined, { root: 'Trail', ellipsis: '{count} more' }],
}

export const breadcrumbTree: PartTree = {
  component: 'Breadcrumb',
  root: {
    part: 'Root',
    options: true,
    bind: { 'aria-label': { when: 'named', value: 'You are here' } },
    children: [
      {
        part: 'List',
        children: [
          {
            part: 'Collection',
            props: { items: ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb'] },
            bind: { maxItems: { when: 'collapsed', value: 3 } },
            fn: { args: ['$entry'] },
            children: [
              { part: 'Separator', when: '$entry.type=ellipsis|!$entry.first' },
              {
                part: 'Item',
                children: [
                  {
                    part: 'button',
                    when: '$entry.type=ellipsis',
                    props: { type: 'button' },
                    bind: { 'aria-label': '$entry.label' },
                    children: [{ part: 'Ellipsis' }],
                  },
                  {
                    part: 'Page',
                    when: ['!$entry.type=ellipsis', '$entry.last', '!active'],
                    children: [{ read: '$entry.item' }],
                  },
                  {
                    part: 'Link',
                    when: ['!$entry.type=ellipsis', '!$entry.last|active'],
                    bind: {
                      href: { from: '$entry.index', format: '#$0' },
                      active: '$entry.last',
                    },
                    children: [{ read: '$entry.item' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
