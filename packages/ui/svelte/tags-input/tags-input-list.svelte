<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputListProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputListClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputListProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.List
  bind:ref
  data-slot="tags-input-list"
  class={cn(tagsInputListClassName, className)}
  {...restProps}
/>
