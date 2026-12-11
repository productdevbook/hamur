import { Component, signal } from '@angular/core'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '@hamur/ui/angular/tag-group/tag-group'

// shadcn has no Tag Group; its chips are the Tags Input's and its remove buttons the Button's.
@Component({
  selector: 'ui-tag-group-demo',
  imports: [
    TagGroup,
    TagGroupEmpty,
    TagGroupTag,
    TagGroupTagContent,
    TagGroupTagRemove,
    TagGroupTagText,
  ],
  template: `
    <div uiTagGroup aria-label="Labels" [onRemove]="remove" class="w-md max-w-full">
      @for (label of labels(); track label) {
        <div uiTagGroupTag [value]="label">
          <div uiTagGroupTagContent>
            <span uiTagGroupTagText></span>
            <button uiTagGroupTagRemove></button>
          </div>
        </div>
      }
      <div uiTagGroupEmpty>No labels.</div>
    </div>
  `,
})
export default class Example {
  readonly labels = signal(['bug', 'docs', 'performance'])
  readonly remove = (values: string[]) =>
    this.labels.update((current) => current.filter((label) => !values.includes(label)))
}
