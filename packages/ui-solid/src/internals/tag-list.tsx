import { createComponent, createEffect, createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { getTagPartTag, warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import { createPartContext } from './context'
import { usePart, useRootInstance } from './primitive'
import type { UsePartProps } from './primitive'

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

type TagComponent = 'TagsInput' | 'TagGroup'

const tagContext = createPartContext<{ readonly tag: TagPartTag }>(
  'Base UI: TagListTagContext is missing. Tag parts must be placed within a Tag.',
)

const sameTag = (a: TagPartTag, b: TagPartTag) =>
  a.key === b.key &&
  Object.is(a.value, b.value) &&
  a.label === b.label &&
  a.disabled === b.disabled &&
  a.removable === b.removable &&
  a.selectable === b.selectable

/** A Tag: its row, and the context its parts read the tag from (their `tag` prop). */
export function TagListTag(
  primitive: Primitive,
  component: TagComponent,
  props: object,
  defaults: { disabled: boolean; removable: boolean; selectable?: boolean },
): JSX.Element {
  const instance = useRootInstance(primitive, component)
  const key = createUniqueId()
  const part = merge(props, { key }) as UsePartProps
  const tag = createMemo(
    () => getTagPartTag(part as Parameters<typeof getTagPartTag>[0], defaults),
    {
      equals: sameTag,
    },
  )
  return createComponent(tagContext.Context, {
    value: {
      get tag() {
        return tag()
      },
    },
    get children() {
      return usePart(instance, 'tag', part, 'div')
    },
  })
}

/** A part placed in a Tag (TagContent, TagText, TagRemove, TagEditInput). */
export function TagListPart(
  primitive: Primitive,
  component: TagComponent,
  slot: string,
  props: UsePartProps,
  tagName: string,
): JSX.Element {
  const instance = useRootInstance(primitive, component)
  const context = tagContext.useOptional()
  if (slot === 'tagEditInput' && !context) {
    // Never present outside a Tag, so its `bind` never warns.
    createEffect(
      () => null,
      () => warnTagPartOutsideTag(component, 'TagEditInput'),
    )
  }
  const base = merge(props, {
    key: createUniqueId(),
    get tag() {
      return context?.tag
    },
  })
  const own = (
    slot === 'tagText'
      ? merge(base, {
          get children() {
            return props.children ?? (context ? String(context.tag.value) : undefined)
          },
        })
      : base
  ) as UsePartProps
  return usePart(instance, slot, own, tagName)
}
