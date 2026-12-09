'use client'
import * as React from 'react'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import { instanceContext, usePart, useRootInstance } from '../primitive'
import type { UsePartProps } from '../primitive'

/** The state of a tag, its content and its text, as the data attributes show it. */
export interface TagListTagState {
  /**
   * Whether focus is on the tag or inside it.
   */
  highlighted: boolean
  /**
   * Whether the tag should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the tag can be removed.
   */
  removable: boolean
  /**
   * Whether the tag is being moved.
   */
  moving: boolean
  /**
   * Where a dragged tag would land relative to this one.
   */
  dropTarget: 'before' | 'after' | null
  /**
   * Whether the tag is being dragged.
   */
  dragging: boolean
}

/** The Tag a part is placed in: its key and props, the `tag` prop of the parts inside it. */
export const TagPartContext = React.createContext<TagPartTag | undefined>(undefined)

/** A Tag: its row, and the context the parts inside it read the tag from. */
export function useTagListTag(
  primitive: Primitive,
  component: string,
  props: object,
  defaults: { disabled: boolean; removable: boolean; selectable?: boolean },
) {
  const instance = useRootInstance(instanceContext(primitive), component)
  const key = React.useId()
  const {
    value,
    label,
    disabled = defaults.disabled,
    removable = defaults.removable,
    selectable = defaults.selectable ?? false,
  } = props as Partial<TagPartTag>
  const own = props as UsePartProps
  const tag = React.useMemo(
    () => ({ key, value, label, disabled, removable, selectable }),
    [key, value, label, disabled, removable, selectable],
  )
  const element = usePart(instance, 'tag', { ...own, partKey: key }, 'div')
  return <TagPartContext.Provider value={tag}>{element}</TagPartContext.Provider>
}

/** A part placed in a Tag (TagContent, TagText, TagRemove, TagEditInput). */
export function useTagListPart(
  primitive: Primitive,
  component: string,
  slot: string,
  props: object,
  tagName: string,
) {
  const instance = useRootInstance(instanceContext(primitive), component)
  const tag = React.useContext(TagPartContext)
  const key = React.useId()
  const own = props as UsePartProps
  const absent = slot === 'tagEditInput' && !tag
  React.useEffect(() => {
    // Never present outside a Tag, so its `bind` never warns.
    if (absent) warnTagPartOutsideTag(component as 'TagsInput', 'TagEditInput')
  }, [absent, component])
  const children =
    slot === 'tagText' && own.children == null && tag ? String(tag.value) : own.children
  return usePart(instance, slot, { ...own, children, tag, partKey: key }, tagName)
}
