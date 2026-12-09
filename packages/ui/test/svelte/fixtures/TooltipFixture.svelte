<script lang="ts">
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../svelte/tooltip'

  let { open, side }: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = $props()
</script>

<TooltipProvider>
  <Tooltip defaultOpen={open}>
    <TooltipTrigger>Hover</TooltipTrigger>
    <TooltipContent {side} class="mt-7">Add to library</TooltipContent>
  </Tooltip>
</TooltipProvider>
