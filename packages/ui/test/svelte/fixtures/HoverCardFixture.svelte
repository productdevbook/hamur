<script lang="ts">
  import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../../svelte/hover-card'

  let { open, side }: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = $props()
</script>

<HoverCard defaultOpen={open}>
  <HoverCardTrigger href="#" delay={0}>@nextjs</HoverCardTrigger>
  <HoverCardContent {side} class="mt-7">The React Framework.</HoverCardContent>
</HoverCard>
