<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Tooltip, TooltipContent, TooltipTrigger } from '#lib/components/ui/tooltip/index.js'
</script>

<Tooltip>
  <TooltipTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Hover
  </TooltipTrigger>
  <TooltipContent>
    <p>Add to library</p>
  </TooltipContent>
</Tooltip>
