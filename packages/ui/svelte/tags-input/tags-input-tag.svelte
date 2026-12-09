<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputTagProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputTagClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputTagProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.Tag
  bind:ref
  data-slot="tags-input-tag"
  class={cn(tagsInputTagClassName, className)}
  {...restProps}
/>
