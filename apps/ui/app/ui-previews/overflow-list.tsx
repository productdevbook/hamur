import { Badge } from '@hamur/ui/react/badge'
import { Button } from '@hamur/ui/react/button'
import {
  DropdownMenuContent,
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@hamur/ui/react/dropdown-menu'
import {
  OverflowList,
  OverflowListHiddenItems,
  OverflowListIndicator,
  OverflowListItem,
} from '@hamur/ui/react/overflow-list'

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
    <div className="flex flex-col gap-2">
      <div className="w-72 max-w-full min-w-32 resize-x overflow-hidden rounded-lg border p-2">
        <OverflowList labels={{ indicator: '{count} more teams' }}>
          {teams.map((team) => (
            <OverflowListItem key={team} value={team}>
              <Badge variant="secondary">{team}</Badge>
            </OverflowListItem>
          ))}
          <OverflowListIndicator>
            {(state) => (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="outline" size="xs" aria-label={state.label} />}
                >
                  {state.hiddenCount} more
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <OverflowListHiddenItems>
                    {(entry) => (
                      <DropdownMenuItem key={entry.index}>{entry.value}</DropdownMenuItem>
                    )}
                  </OverflowListHiddenItems>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </OverflowListIndicator>
        </OverflowList>
      </div>
      <p className="text-sm text-muted-foreground">Drag the corner to resize the row.</p>
    </div>
  )
}
