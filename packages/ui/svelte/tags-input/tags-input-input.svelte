<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputInputProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputInputClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputInputProps & {
    ref?: HTMLInputElement | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.Input
  bind:ref
  data-slot="tags-input-input"
  class={cn(tagsInputInputClassName, className)}
  {...restProps}
/>
