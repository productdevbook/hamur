<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Tooltip, TooltipContent, TooltipTrigger } from '#lib/components/ui/tooltip/index.js'

  const sides = ['left', 'top', 'bottom', 'right'] as const
</script>

<div class="flex flex-wrap gap-2">
  {#each sides as side (side)}
    <Tooltip>
      <TooltipTrigger>
        {#snippet render(props)}
          <Button {...props} variant="outline" class="w-fit capitalize" />
        {/snippet}
        {side}
      </TooltipTrigger>
      <TooltipContent {side}>
        <p>Add to library</p>
      </TooltipContent>
    </Tooltip>
  {/each}
</div>
