<script lang="ts">
  import { getTagsInputCount } from '@hamur/ui-dom/tags-input'
  import Part from '../internals/Part.svelte'
  import { attach, useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import type { TagsInputInputProps } from './types'

  /**
   * The text field new tags are typed into. Place it after the List. It is described by the count
   * of tags, rendered as its next sibling.
   * Renders an `<input>`.
   */
  let {
    ref = $bindable(null),
    ...rest
  }: TagsInputInputProps & { ref?: HTMLInputElement | null | undefined } = $props()
  const uid = $props.id()
  const countId = `base-ui-${uid}`
  const own = () => rest as Record<string | symbol, any>
  // A part that renders this one (an Autocomplete's Input) binds after it, not before: its skip of
  // its own later handlers on a native event must not skip this Input's.
  const part = usePart(
    'tags-input',
    'input',
    () => ({}),
    () => {
      const { [attach]: _outer, ...others } = own()
      return { ...others, 'aria-describedby': rest['aria-describedby'] ?? countId }
    },
    { ref: (node) => (ref = node as typeof ref), attach: (element) => own()[attach]?.(element) },
  )
  const count = useSelect(useInstance('tags-input')!, getTagsInputCount)
  const counter = usePart(
    'tags-input',
    'count',
    () => ({}),
    () => ({ id: countId, children: text }),
    { presence: false },
  )
</script>

{#snippet text()}{count.value}{/snippet}<Part {part} tag="input" /><Part part={counter} tag="span" />
