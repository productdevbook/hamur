import {
  TagsInputFieldLink,
  getTagsInputCount,
  tagsInputPrimitive,
  tagsInputTagDefaults,
  tagsInputTags,
} from '@hamur/ui-dom/tags-input'
import type { TagsInputView } from '@hamur/ui-dom/tags-input'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { groupRoot, isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { listForm } from '../internals/list-form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { tagHooks, tagPartHooks } from '../internals/tag-list'
import { fallbackText, keepAuthored, textControl } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-tags-input`
const TAG = `${ROOT}-tag`
const COUNT = `${ROOT}-count`
const part = (options?: Parameters<typeof tagPartHooks>[2]) =>
  tagPartHooks(TAG, tagsInputTagDefaults, options)

/** One entry per tag under the name, while the root is enabled. */
function entries(instance: AnyInstance) {
  const state = instance.state as TagsInputView
  const options = instance.options as { name?: string; disabled?: boolean }
  const name = state.field.name ?? options.name
  if (!name || options.disabled || state.field.disabled) return []
  return state.value.map((value) => [name, value] as const)
}

/** The hidden input the Field validates, and the tags as the form's entries, with no input. */
class TagsInputForm extends listForm({ slots: ['hiddenInput'], main: 'hiddenInput', entries }) {
  static override hidden = ['hiddenInput', 'nameInput']

  protected override also(cleanups: (() => void)[]) {
    super.also(cleanups)
    cleanups.push(
      this.instance.watch((tracker) => {
        const { state, options } = this.instance.view(tracker)
        void [(state as TagsInputView).value, (state as TagsInputView).field]
        void [(options as { name?: string }).name, (options as { disabled?: boolean }).disabled]
        queueMicrotask(() => this.syncForm())
      }),
    )
  }
}

const group = groupRoot(TagsInputFieldLink, { scoped: false, labelableId: true, groupField: true })

const parts: Elements<typeof tagsInputPrimitive, typeof tagsInputTags> = defineParts(
  tagsInputPrimitive,
  tagsInputTags,
  {
    form: TagsInputForm,
    formAssociated: true,
    parts: {
      // The Root is its Field's control through its link; the status region follows it.
      root: {
        ...group,
        options: (host) => ({ direction: isRtl(host) ? 'rtl' : 'ltr' }),
        bind(element, instance, own) {
          const stop = group.bind!(element, instance, own)
          const unstatus = addStatus(own.host, `${ROOT}-status`, 'after')
          return () => {
            unstatus()
            stop?.()
          }
        },
      },
      list: { options: authorLabels },
      tag: tagHooks(tagsInputTagDefaults, `${TAG}-content`),
      tagContent: part(),
      tagText: part({ text: true }),
      tagEditInput: part({ component: 'TagsInput', warn: 'TagEditInput' }),
      tagRemove: part(),
      // The count text that describes the Input follows it, unless the author's description does;
      // an `autocomplete` the author wrote on the input stays.
      input: keepAuthored(
        {
          options(host) {
            const input = host.firstElementChild
            if (!input) return {}
            let count = input.nextElementSibling
            if (count?.localName !== COUNT) {
              count = host.ownerDocument.createElement(COUNT)
              input.after(count)
            }
            if (!count.id) count.id = keyOf(count)
            if (!input.hasAttribute('aria-describedby'))
              input.setAttribute('aria-describedby', count.id)
            return {}
          },
          bind(element, instance, own) {
            const stop = textControl.bind!(element, instance, own)
            return () => {
              stop?.()
              const count = element.nextElementSibling
              if (count?.localName === COUNT) count.remove()
            }
          },
        },
        'autocomplete',
      ),
      count: fallbackText(
        ({ state, options }) => getTagsInputCount(state, options) as string | null,
      ),
      status: { rootOf: (host) => host.previousElementSibling },
    },
  },
)

/**
 * A text field whose value is the list of tags typed into it: `<hamur-tags-input>` around a
 * `<hamur-tags-input-list>` of tags and a `<hamur-tags-input-input>`, followed by its status
 * region. Form-associated: the form gets one entry per tag under its `name`.
 */
export const TagsInput: Pick<
  Elements<typeof tagsInputPrimitive, typeof tagsInputTags>,
  | 'Root'
  | 'List'
  | 'Tag'
  | 'TagContent'
  | 'TagText'
  | 'TagRemove'
  | 'TagEditInput'
  | 'Input'
  | 'Clear'
> = {
  Root: parts.Root,
  List: parts.List,
  Tag: parts.Tag,
  TagContent: parts.TagContent,
  TagText: parts.TagText,
  TagRemove: parts.TagRemove,
  TagEditInput: parts.TagEditInput,
  Input: parts.Input,
  Clear: parts.Clear,
}
