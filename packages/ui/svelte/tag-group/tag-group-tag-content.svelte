<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TagGroup as TagGroupPrimitive,
    type TagGroupTagContentProps,
  } from '@hamur/ui-svelte/tag-group'
  import { tagGroupTagCheckClassName, tagGroupTagContentClassName } from '../../styles/tag-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TagGroupTagContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TagGroupPrimitive.TagContent
  bind:ref
  data-slot="tag-group-tag-content"
  class={cn(tagGroupTagContentClassName, className)}
  {...restProps}
>
  <!-- lucide's Check, inline and hidden from assistive technology, shown while selected. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={tagGroupTagCheckClassName}
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
  {@render children?.()}
</TagGroupPrimitive.TagContent>
