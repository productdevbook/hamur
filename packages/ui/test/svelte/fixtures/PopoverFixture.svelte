<script lang="ts">
  import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
  } from '../../../svelte/popover'

  let { open, side }: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = $props()
</script>

<Popover defaultOpen={open}>
  <PopoverTrigger>Open</PopoverTrigger>
  <PopoverContent {side} class="mt-7">
    <PopoverHeader class="mt-7">
      <PopoverTitle class="mt-7">Dimensions</PopoverTitle>
      <PopoverDescription class="mt-7">Set the dimensions for the layer.</PopoverDescription>
    </PopoverHeader>
  </PopoverContent>
</Popover>
