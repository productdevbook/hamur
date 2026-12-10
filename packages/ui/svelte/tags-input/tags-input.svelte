<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagsInput as TagsInputPrimitive,
    type TagsInputRootProps,
  } from '@hamur/ui-svelte/tags-input'
  import { tagsInputClassName } from '../../styles/tags-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagsInputRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagsInputPrimitive.Root
  bind:ref
  data-slot="tags-input"
  class={cn(tagsInputClassName, className)}
  {...restProps}
/>
