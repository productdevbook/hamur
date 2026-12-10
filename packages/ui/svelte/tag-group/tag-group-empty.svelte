<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagGroup as TagGroupPrimitive,
    type TagGroupEmptyProps,
  } from '@hamur/ui-svelte/tag-group'
  import { tagGroupEmptyClassName } from '../../styles/tag-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagGroupEmptyProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagGroupPrimitive.Empty
  bind:ref
  data-slot="tag-group-empty"
  class={cn(tagGroupEmptyClassName, className)}
  {...restProps}
/>
