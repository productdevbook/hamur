import { computed, createTextVNode, inject, onMounted, provide, useId } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import type { TagState } from '@hamur/ui-core'
import { getTagPartTag, warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import type { PartLife } from './primitive'

/** The state of a tag, its content and its text, as the data attributes show it. */
export interface TagListTagState extends TagState {}

const TagKey: InjectionKey<ComputedRef<TagPartTag>> = Symbol('TagListTag')

interface TagDefaults {
  disabled: boolean
  removable: boolean
  selectable?: boolean | undefined
}

/** A Tag: its key and props as a `TagPartTag`, which the parts inside it read as their `tag` prop. */
export const tagLife =
  (defaults: TagDefaults): PartLife =>
  (_instance, props) => {
    const key = useId()
    const tag = computed(() =>
      getTagPartTag(
        {
          key,
          value: props.value,
          label: props.label as string | undefined,
          disabled: props.disabled as boolean | undefined,
          removable: props.removable as boolean | undefined,
          selectable: props.selectable as boolean | undefined,
        },
        defaults,
      ),
    )
    provide(TagKey, tag)
    return {
      props: new Proxy(props, {
        get: (target, name) => (name === 'partKey' ? key : target[name as string]),
      }),
    }
  }

/**
 * A part placed in a Tag (TagContent, TagText, TagRemove, TagEditInput): its own key and the Tag's
 * `tag`. A TagText without children renders `String(value)`; a TagRemove takes its `id` and
 * `aria-label` from the attributes (slot props the primitive reads, which Vue does not declare);
 * a TagEditInput is never present outside a Tag, so it warns here.
 */
export const tagPartLife =
  (component: 'TagGroup' | 'TagsInput', slot: string): PartLife =>
  (_instance, props, attrs) => {
    const tag = inject(TagKey, undefined)
    const key = useId()
    if (slot === 'tagEditInput') {
      onMounted(() => {
        if (!tag) warnTagPartOutsideTag(component, 'TagEditInput')
      })
    }
    return {
      props: new Proxy(props, {
        get: (target, name) =>
          name === 'tag'
            ? tag?.value
            : name === 'partKey'
              ? key
              : slot === 'tagRemove' && name === 'id'
                ? attrs.id
                : slot === 'tagRemove' && name === 'ariaLabel'
                  ? attrs['aria-label']
                  : target[name as string],
      }),
      children:
        slot === 'tagText'
          ? (children) =>
              children ?? (tag ? () => [createTextVNode(String(tag.value.value))] : undefined)
          : undefined,
    }
  }
