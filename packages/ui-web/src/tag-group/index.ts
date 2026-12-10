import { tagGroupPrimitive, tagGroupTagDefaults, tagGroupTags } from '@hamur/ui-dom/tag-group'
import { addStatus } from '../internals/commit'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { tagHooks, tagPartHooks } from '../internals/tag-list'

const ROOT = `${ELEMENT_PREFIX}-tag-group`
const TAG = `${ROOT}-tag`
const part = (options?: Parameters<typeof tagPartHooks>[2]) =>
  tagPartHooks(TAG, tagGroupTagDefaults, options)

const parts: Elements<typeof tagGroupPrimitive, typeof tagGroupTags> = defineParts(
  tagGroupPrimitive,
  tagGroupTags,
  {
    parts: {
      // The status region after the Root, which the five render; the direction of the page around it.
      root: {
        options: (host) => ({ ...authorLabels(host), direction: isRtl(host) ? 'rtl' : 'ltr' }),
        bind: (_, __, { host }) => addStatus(host, `${ROOT}-status`, 'after'),
      },
      tag: tagHooks(tagGroupTagDefaults, `${TAG}-content`),
      tagContent: part(),
      tagText: part({ text: true }),
      tagRemove: part(),
      status: { rootOf: (host) => host.previousElementSibling },
    },
  },
)

/**
 * Groups the tags the app shows: `<hamur-tag-group>` around `<hamur-tag-group-tag>`s, a grid with
 * one row per tag, removed through `onRemove`, followed by its status region.
 */
export const TagGroup = {
  Root: parts.Root,
  Tag: parts.Tag,
  TagContent: parts.TagContent,
  TagText: parts.TagText,
  TagRemove: parts.TagRemove,
  Empty: parts.Empty,
}
