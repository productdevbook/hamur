/**
 * What the tag lists (TagGroup, TagsInput) add to their parts on web, over the grid list of
 * `@hamur/ui-dom/tag-list`: a Tag's key and value, and the Tag that each part inside it reads as its
 * `tag` prop, followed while the Tag's props change. The Tags are the author's markup.
 */
import { getTagPartTag, warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import { keyOf } from './composite'
import { attach } from './primitive'
import type { PartHooks } from './primitive'

type TagElement = HTMLElement & {
  value?: unknown
  label?: string
  disabled?: boolean
  removable?: boolean
  selectable?: boolean
}
type Defaults = { disabled: boolean; removable: boolean; selectable?: boolean | undefined }

/** A Tag's `value`: the property, else the attribute (a string). */
const valueOf = (tag: TagElement) => tag.value ?? tag.getAttribute('value') ?? undefined

const readers = new WeakMap<Element, Set<() => void>>()
const last = new WeakMap<Element, TagPartTag>()

function tagOf(tag: TagElement, defaults: Defaults) {
  const next = getTagPartTag(
    {
      key: keyOf(tag),
      value: valueOf(tag),
      label: tag.label,
      disabled: tag.disabled,
      removable: tag.removable,
      selectable: tag.selectable,
    },
    defaults,
  )
  const before = last.get(tag)
  if (
    before &&
    Object.is(before.value, next.value) &&
    before.label === next.label &&
    before.disabled === next.disabled &&
    before.removable === next.removable &&
    before.selectable === next.selectable
  )
    return before
  last.set(tag, next)
  return next
}

const notify = (tag: Element) => {
  for (const read of readers.get(tag) ?? []) read()
}

/**
 * A Tag: its key and value; the parts inside it read its props again when they change. Its
 * TagContent binds first, so the Tag's check finds its one cell.
 */
export const tagHooks = (defaults: Defaults, contentTag: string): PartHooks => ({
  options(host) {
    for (const child of host.children) if (child.localName === contentTag) attach(child)
    const before = last.get(host)
    if (before && before !== tagOf(host, defaults)) queueMicrotask(() => notify(host))
    return { key: keyOf(host), value: valueOf(host) }
  },
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    return () => observer.disconnect()
  },
})

/**
 * A part placed in a Tag (TagContent, TagText, TagRemove, TagEditInput): its own key and the Tag
 * around it as `tag`. A TagText with no content of the author's shows `String(value)`.
 */
export const tagPartHooks = (
  tagName: string,
  defaults: Defaults,
  { text = false, component = '', warn = '' } = {},
): PartHooks => {
  const tagElement = (host: Element) =>
    host.parentElement?.closest<TagElement>(tagName) ?? undefined
  return {
    options(host) {
      const tag = tagElement(host)
      return { key: keyOf(host), tag: tag ? tagOf(tag, defaults) : undefined }
    },
    bind(element, _, { host, refresh }) {
      const tag = tagElement(host)
      if (!tag) {
        if (warn) warnTagPartOutsideTag(component as 'TagGroup', warn)
        return undefined
      }
      const node = text ? element.ownerDocument.createTextNode('') : undefined
      const show = () => {
        if (!node) return
        node.data = String(tagOf(tag, defaults).value)
        if ([...element.childNodes].some((child) => child !== node)) node.remove()
        else if (node.parentNode !== element) element.append(node)
      }
      const read = () => {
        refresh()
        show()
      }
      show()
      const observer = node && new MutationObserver(show)
      observer?.observe(element, { childList: true })
      let set = readers.get(tag)
      if (!set) readers.set(tag, (set = new Set()))
      set.add(read)
      return () => {
        set.delete(read)
        observer?.disconnect()
        node?.remove()
      }
    },
  }
}
