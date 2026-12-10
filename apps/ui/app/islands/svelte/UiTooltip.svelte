<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/svelte/tooltip/index.js'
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
