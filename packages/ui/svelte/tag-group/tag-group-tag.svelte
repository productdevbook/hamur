<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagGroup as TagGroupPrimitive,
    type TagGroupTagProps,
  } from '@hamur/ui-svelte/tag-group'
  import { tagGroupTagClassName } from '../../styles/tag-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagGroupTagProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagGroupPrimitive.Tag
  bind:ref
  data-slot="tag-group-tag"
  class={cn(tagGroupTagClassName, className)}
  {...restProps}
/>
