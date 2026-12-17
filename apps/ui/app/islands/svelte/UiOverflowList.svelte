<script lang="ts">
  import { Badge } from '@hamur/ui/svelte/badge/index.js'
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
  } from '@hamur/ui/svelte/dropdown-menu/index.js'
  import {
    OverflowList,
    OverflowListHiddenItems,
    OverflowListIndicator,
    OverflowListItem,
  } from '@hamur/ui/svelte/overflow-list/index.js'

  const teams = ['Design', 'Engineering', 'Marketing', 'Sales', 'Support', 'Legal', 'Finance', 'People']
  const labels = { indicator: '{count} more teams' }
</script>

<div class="flex flex-col gap-2">
  <div class="w-72 max-w-full min-w-32 resize-x overflow-hidden rounded-lg border p-2">
    <OverflowList {labels}>
      {#each teams as team (team)}
        <OverflowListItem value={team}>
          <Badge variant="secondary">{team}</Badge>
        </OverflowListItem>
      {/each}
      <OverflowListIndicator>
        {#snippet children(state)}
          <DropdownMenu>
            <DropdownMenuTrigger>
              {#snippet render(props)}
                <Button {...props} variant="outline" size="xs" aria-label={state.label} />
              {/snippet}
              {state.hiddenCount} more
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <OverflowListHiddenItems>
                {#snippet children(entry)}
                  <DropdownMenuItem>{entry.value}</DropdownMenuItem>
                {/snippet}
              </OverflowListHiddenItems>
            </DropdownMenuContent>
          </DropdownMenu>
        {/snippet}
      </OverflowListIndicator>
    </OverflowList>
  </div>
  <p class="text-sm text-muted-foreground">Drag the corner to resize the row.</p>
</div>
