<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
  } from '@hamur/ui/svelte/collapsible/index.js'

  let isOpen = $state(false)
</script>

<Collapsible
  open={isOpen}
  onOpenChange={(open) => (isOpen = open)}
  class="flex w-[350px] max-w-full flex-col gap-2"
>
  <div class="flex items-center justify-between gap-4 px-4">
    <h4 class="text-sm font-semibold">@peduarte starred 3 repositories</h4>
    <CollapsibleTrigger>
      {#snippet render(props)}
        <Button {...props} variant="ghost" size="icon" class="size-8" />
      {/snippet}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
      </svg>
      <span class="sr-only">Toggle</span>
    </CollapsibleTrigger>
  </div>
  <div class="rounded-md border px-4 py-2 font-mono text-sm">@radix-ui/primitives</div>
  <CollapsibleContent class="flex flex-col gap-2">
    <div class="rounded-md border px-4 py-2 font-mono text-sm">@radix-ui/colors</div>
    <div class="rounded-md border px-4 py-2 font-mono text-sm">@stitches/react</div>
  </CollapsibleContent>
</Collapsible>
