<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputTagContentProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputTagContentClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputTagContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.TagContent
  bind:ref
  data-slot="tags-input-tag-content"
  class={cn(tagsInputTagContentClassName, className)}
  {...restProps}
/>
