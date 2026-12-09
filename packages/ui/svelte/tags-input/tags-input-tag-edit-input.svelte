<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputTagEditInputProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputTagEditInputClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputTagEditInputProps & {
    ref?: HTMLElementTagNameMap['input'] | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.TagEditInput
  bind:ref
  data-slot="tags-input-tag-edit-input"
  class={cn(tagsInputTagEditInputClassName, className)}
  {...restProps}
/>
