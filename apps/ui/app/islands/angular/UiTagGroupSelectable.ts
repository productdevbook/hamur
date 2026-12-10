import { Component } from '@angular/core'
import {
  TagGroup,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagText,
} from '@hamur/ui/angular/tag-group/tag-group'

@Component({
  selector: 'ui-tag-group-selectable-demo',
  imports: [TagGroup, TagGroupTag, TagGroupTagContent, TagGroupTagText],
  template: `
    <div
      uiTagGroup
      aria-label="Status"
      selectable
      multiple
      [defaultValue]="['open']"
      class="w-md max-w-full"
    >
      @for (status of statuses; track status.value) {
        <div uiTagGroupTag [value]="status.value" [disabled]="status.disabled">
          <div uiTagGroupTagContent>
            <span uiTagGroupTagText>{{ status.label }}</span>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  readonly statuses = [
    { value: 'open', label: 'Open', disabled: false },
    { value: 'in-review', label: 'In review', disabled: false },
    { value: 'merged', label: 'Merged', disabled: false },
    { value: 'archived', label: 'Archived', disabled: true },
  ]
}
