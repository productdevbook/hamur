<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridCaptionProps } from '@hamur/ui-svelte/treegrid'
  import { treegridCaptionClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridCaptionProps & {
    ref?: HTMLElementTagNameMap['caption'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Caption
  bind:ref
  data-slot="treegrid-caption"
  class={cn(treegridCaptionClassName, className)}
  {...restProps}
/>
