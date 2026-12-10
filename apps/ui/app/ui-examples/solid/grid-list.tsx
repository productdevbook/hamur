import { Button } from '@/components/ui/button'
import {
  GridList,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemIndicator,
  GridListItemText,
} from '@/components/ui/grid-list'
import { For } from 'solid-js'

const files = [
  { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
  { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
]

// shadcn has no Grid List; the rows are laid out as its Item.
export default function GridListDemo() {
  return (
    <GridList
      aria-label="Files"
      selectable
      multiple
      defaultValue={['report']}
      class="w-md max-w-full"
    >
      <For each={files}>
        {(file) => (
          <GridListItem value={file.value}>
            <GridListItemContent>
              <GridListItemIndicator keepMounted />
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <GridListItemText>{file.name}</GridListItemText>
                <GridListItemDescription>{file.details}</GridListItemDescription>
              </div>
              <Button variant="outline" size="sm">
                Share
              </Button>
            </GridListItemContent>
          </GridListItem>
        )}
      </For>
    </GridList>
  )
}
