<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagGroup as TagGroupPrimitive,
    type TagGroupTagTextProps,
  } from '@hamur/ui-svelte/tag-group'
  import { tagGroupTagTextClassName } from '../../styles/tag-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TagGroupTagTextProps & {
    class?: ClassValue
  } = $props()
</script>

<TagGroupPrimitive.TagText
  bind:ref
  data-slot="tag-group-tag-text"
  class={cn(tagGroupTagTextClassName, className)}
  {...restProps}
/>
