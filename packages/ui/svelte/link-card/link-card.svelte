<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { LinkCard as LinkCardPrimitive, type LinkCardRootProps } from '@hamur/ui-svelte/link-card'
  import { linkCardClassName } from '../../styles/link-card.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LinkCardRootProps & { class?: ClassValue } = $props()
</script>

<LinkCardPrimitive.Root
  bind:ref
  data-slot="link-card"
  class={cn(linkCardClassName, className)}
  {...restProps}
/>
