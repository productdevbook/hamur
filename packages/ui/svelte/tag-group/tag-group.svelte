<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagGroup as TagGroupPrimitive,
    type TagGroupRootProps,
  } from '@hamur/ui-svelte/tag-group'
  import { tagGroupClassName } from '../../styles/tag-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagGroupRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagGroupPrimitive.Root
  bind:ref
  data-slot="tag-group"
  class={cn(tagGroupClassName, className)}
  {...restProps}
/>
