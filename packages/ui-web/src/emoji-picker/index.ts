import type { EmojiPickerCell, EmojiPickerGroup, EmojiPickerRow } from '@hamur/ui-core'
import {
  emojiPickerPrimitive,
  emojiPickerTags,
  getEmojiPickerView,
} from '@hamur/ui-dom/emoji-picker'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { listForm } from '../internals/list-form'
import { authorLabels, authorNamed } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { changeEvents } from '../internals/events'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-emoji-picker`
const GROUP = `${ROOT}-group`
const GROUP_LABEL = `${ROOT}-group-label`
const ROW = `${ROOT}-row`
const ITEM = `${ROOT}-item`
const GENERATED = 'data-generated'

const updates = new WeakMap<Element, () => void>()
const events = new WeakMap<Element, Props>()

function pickerEvents(host: HTMLElement) {
  let own = events.get(host)
  if (!own) {
    own = {
      ...changeEvents(host, ['value', 'search', 'skinTone']),
      onEmojiSelect: (emoji: unknown, details: unknown) => {
        ;(host as Props).onEmojiSelect?.(emoji, details)
        host.dispatchEvent(
          new CustomEvent('emojiselect', { detail: { emoji, details }, composed: true }),
        )
      },
    }
    events.set(host, own)
  }
  return own
}

/**
 * Reconciles the generated children of `host`: one element of `tag` per model, in order, each
 * given its model as `prop`. Children the author wrote are left alone.
 */
function reconcile<M>(
  host: HTMLElement,
  tag: string,
  prop: string,
  models: readonly M[],
  id: (model: M) => string | number,
  fill?: (child: HTMLElement) => void,
  before?: Element,
) {
  const doc = host.ownerDocument
  const current = new Map<string, HTMLElement>()
  for (const child of host.children)
    if (child.localName === tag && child.hasAttribute(GENERATED))
      current.set((child as HTMLElement).dataset.id!, child as HTMLElement)
  let cursor: Element | null = before === undefined ? host.firstElementChild : before.nextElementSibling
  for (const model of models) {
    const key = String(id(model))
    let child = current.get(key)
    current.delete(key)
    if (!child) {
      child = doc.createElement(tag)
      child.setAttribute(GENERATED, '')
      child.dataset.id = key
      ;(child as Props)[prop] = model
      fill?.(child)
    } else if ((child as Props)[prop] !== model) {
      ;(child as Props)[prop] = model
      updates.get(child)?.()
    }
    if (child !== cursor) host.insertBefore(child, cursor)
    else cursor = cursor.nextElementSibling
  }
  for (const stale of current.values()) stale.remove()
}

const authored = (host: HTMLElement) =>
  [...host.children].some((child) => !child.hasAttribute(GENERATED))

const modelPart = (
  prop: string,
  render?: (host: HTMLElement, model: any) => void,
): PartHooks => ({
  options: (host) => ({ key: keyOf(host), [prop]: (host as Props)[prop] }),
  bind(_, __, { host, refresh }) {
    const sync = () => {
      refresh()
      if (host.hasAttribute(GENERATED) && !authored(host)) render?.(host, (host as Props)[prop])
    }
    updates.set(host, sync)
    if (host.hasAttribute(GENERATED)) render?.(host, (host as Props)[prop])
    return () => updates.delete(host)
  },
})

const labelled: PartHooks = {
  options: (host) => authorLabels(host.firstElementChild?.localName === 'input' ? host.firstElementChild : host),
}

const parts: Elements<typeof emojiPickerPrimitive, typeof emojiPickerTags> = defineParts(
  emojiPickerPrimitive,
  emojiPickerTags,
  {
    form: listForm({ slots: ['input'], main: 'input' }),
    formAssociated: true,
    parts: {
      root: {
        options: (host) => ({
          ...pickerEvents(host),
          direction: isRtl(host) ? 'rtl' : 'ltr',
        }),
        bind: (_, __, { host }) => addStatus(host, `${ROOT}-status`, 'after'),
      },
      search: labelled,
      searchClear: authorNamed,
      categories: labelled,
      category: {
        ...authorNamed,
        options: (host) => ({ ...authorNamed.options?.(host), key: keyOf(host) }),
      },
      skinTone: labelled,
      skinToneItem: {
        ...authorNamed,
        options: (host) => ({ ...authorNamed.options?.(host), key: keyOf(host) }),
      },
      list: {
        options: (host) => authorLabels(host),
        bind(element, instance, { host }) {
          if (authored(host)) return undefined
          const render = () => {
            const { state, options } = instance
            const view = getEmojiPickerView(state as never, options as never)
            const groups: EmojiPickerGroup[] = view.status === 'ready' ? view.window.groups : []
            reconcile(host, GROUP, 'group', groups, (group) => group.id)
          }
          render()
          return instance.watch((tracker) => {
            const view = instance.view(tracker)
            void getEmojiPickerView(view.state as never, view.options as never)
            queueMicrotask(render)
          })
        },
      },
      group: modelPart('group', (host, group: EmojiPickerGroup) => {
        const label = host.firstElementChild?.localName === GROUP_LABEL ? host.firstElementChild : null
        let labelElement = label as HTMLElement | null
        if (!labelElement) {
          labelElement = host.ownerDocument.createElement(GROUP_LABEL)
          labelElement.setAttribute(GENERATED, '')
          ;(labelElement as Props).group = group
          host.prepend(labelElement)
        } else if ((labelElement as Props).group !== group) {
          ;(labelElement as Props).group = group
          updates.get(labelElement)?.()
        }
        reconcile(host, ROW, 'row', group.rows, (row: EmojiPickerRow) => row.index, undefined, labelElement)
      }),
      groupLabel: modelPart('group', (host, group: EmojiPickerGroup) => {
        host.textContent = group.label
      }),
      row: modelPart('row', (host, row: EmojiPickerRow) =>
        reconcile(host, ITEM, 'cell', row.cells, (cell: EmojiPickerCell) => cell.key),
      ),
      item: modelPart('cell', (host, cell: EmojiPickerCell) => {
        if (cell.custom && cell.entry.src) {
          let image = host.firstElementChild as HTMLImageElement | null
          if (image?.localName !== 'img') {
            host.textContent = ''
            image = host.ownerDocument.createElement('img')
            image.alt = ''
            image.draggable = false
            host.append(image)
          }
          if (image.getAttribute('src') !== cell.entry.src) image.src = cell.entry.src
        } else if (host.textContent !== cell.emoji) {
          host.textContent = cell.emoji
        }
      }),
      status: { rootOf: (host) => host.previousElementSibling },
    },
  },
)

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A picker of emoji: `<hamur-emoji-picker>` around a `<hamur-emoji-picker-search>`, a
 * `<hamur-emoji-picker-viewport>` with a `<hamur-emoji-picker-list>` and a skin tone radio group,
 * followed by its status region. The list renders its groups, rows and emoji from `data`.
 */
export const EmojiPicker: Record<
  | 'Root'
  | 'Search'
  | 'SearchClear'
  | 'Categories'
  | 'Category'
  | 'Viewport'
  | 'Loading'
  | 'Error'
  | 'Empty'
  | 'List'
  | 'Group'
  | 'GroupLabel'
  | 'Row'
  | 'Item'
  | 'ActiveEmoji'
  | 'SkinTone'
  | 'SkinToneItem',
  ElementClass
> = {
  Root: parts.Root,
  Search: parts.Search,
  SearchClear: parts.SearchClear,
  Categories: parts.Categories,
  Category: parts.Category,
  Viewport: parts.Viewport,
  Loading: parts.Loading,
  Error: parts.Error,
  Empty: parts.Empty,
  List: parts.List,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Row: parts.Row,
  Item: parts.Item,
  ActiveEmoji: parts.ActiveEmoji,
  SkinTone: parts.SkinTone,
  SkinToneItem: parts.SkinToneItem,
}
