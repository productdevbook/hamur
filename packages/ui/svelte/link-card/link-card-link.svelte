<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { LinkCard as LinkCardPrimitive, type LinkCardLinkProps } from '@hamur/ui-svelte/link-card'
  import { linkCardLinkClassName } from '../../styles/link-card.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LinkCardLinkProps & { class?: ClassValue } = $props()
</script>

<LinkCardPrimitive.Link
  bind:ref
  data-slot="link-card-link"
  class={cn(linkCardLinkClassName, className)}
  {...restProps}
/>
