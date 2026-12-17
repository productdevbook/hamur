import { For } from 'solid-js'
import { Badge } from '@hamur/ui/solid/badge'
import { Button } from '@hamur/ui/solid/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@hamur/ui/solid/dropdown-menu'
import {
  OverflowList,
  OverflowListHiddenItems,
  OverflowListIndicator,
  OverflowListItem,
} from '@hamur/ui/solid/overflow-list'

const teams = [
  'Design',
  'Engineering',
  'Marketing',
  'Sales',
  'Support',
  'Legal',
  'Finance',
  'People',
]

export default function OverflowListDemo() {
  return (
    <div class="flex flex-col gap-2">
      <div class="w-72 max-w-full min-w-32 resize-x overflow-hidden rounded-lg border p-2">
        <OverflowList labels={{ indicator: '{count} more teams' }}>
          <For each={teams}>
            {(team) => (
              <OverflowListItem value={team}>
                <Badge variant="secondary">{team}</Badge>
              </OverflowListItem>
            )}
          </For>
          <OverflowListIndicator>
            {(state) => (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={(props) => (
                    <Button variant="outline" size="xs" aria-label={state.label} {...props} />
                  )}
                >
                  {state.hiddenCount} more
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <OverflowListHiddenItems>
                    {(entry) => <DropdownMenuItem>{entry.value}</DropdownMenuItem>}
                  </OverflowListHiddenItems>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </OverflowListIndicator>
        </OverflowList>
      </div>
      <p class="text-sm text-muted-foreground">Drag the corner to resize the row.</p>
    </div>
  )
}
