import { Component, signal } from '@angular/core'
import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/angular/tags-input/tags-input'

// Enter or a double-click on a tag edits it; typing a topic already there is refused.
@Component({
  selector: 'ui-tags-input-editable-demo',
  imports: [
    TagsInput,
    TagsInputClear,
    TagsInputInput,
    TagsInputList,
    TagsInputTag,
    TagsInputTagContent,
    TagsInputTagEditInput,
    TagsInputTagRemove,
    TagsInputTagText,
  ],
  template: `
    <div
      uiTagsInput
      [value]="topics()"
      (valueChange)="topics.set($event.value)"
      editable
      class="w-md max-w-full"
    >
      <div uiTagsInputList aria-label="Topics">
        @for (topic of topics(); track topic) {
          <div uiTagsInputTag [value]="topic">
            <div uiTagsInputTagContent>
              <span uiTagsInputTagText></span>
              <input uiTagsInputTagEditInput />
              <button uiTagsInputTagRemove></button>
            </div>
          </div>
        }
      </div>
      <input uiTagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
      <button uiTagsInputClear aria-label="Remove all topics"></button>
    </div>
  `,
})
export default class Example {
  readonly topics = signal(['react', 'vue'])
}
