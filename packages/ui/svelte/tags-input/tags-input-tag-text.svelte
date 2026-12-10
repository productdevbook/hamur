<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputTagTextProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputTagTextClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputTagTextProps & {
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.TagText
  bind:ref
  data-slot="tags-input-tag-text"
  class={cn(tagsInputTagTextClassName, className)}
  {...restProps}
/>
