import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  GridList,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemIndicator,
  GridListItemText,
} from '@hamur/ui/angular/grid-list/grid-list'

// shadcn has no Grid List; the rows are laid out as its Item.
@Component({
  selector: 'ui-grid-list-demo',
  imports: [
    Button,
    GridList,
    GridListItem,
    GridListItemContent,
    GridListItemDescription,
    GridListItemIndicator,
    GridListItemText,
  ],
  template: `
    <div
      uiGridList
      aria-label="Files"
      selectable
      multiple
      [defaultValue]="['report']"
      class="w-md max-w-full"
    >
      @for (file of files; track file.value) {
        <div uiGridListItem [value]="file.value">
          <div uiGridListItemContent>
            <span uiGridListItemIndicator keepMounted></span>
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <span uiGridListItemText>{{ file.name }}</span>
              <span uiGridListItemDescription>{{ file.details }}</span>
            </div>
            <button uiButton variant="outline" size="sm">Share</button>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  files = [
    { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
    { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
    { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
  ]
}
