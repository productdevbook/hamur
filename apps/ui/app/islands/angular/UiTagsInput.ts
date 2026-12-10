import { Component, signal } from '@angular/core'
import {
  TagsInput,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/angular/tags-input/tags-input'

// shadcn has no Tags Input; its box is the Input's and its remove buttons are the Button's.
@Component({
  selector: 'ui-tags-input-demo',
  imports: [
    TagsInput,
    TagsInputInput,
    TagsInputList,
    TagsInputTag,
    TagsInputTagContent,
    TagsInputTagRemove,
    TagsInputTagText,
  ],
  template: `
    <div
      uiTagsInput
      [value]="topics()"
      (valueChange)="topics.set($event.value)"
      class="w-md max-w-full"
    >
      <div uiTagsInputList aria-label="Topics">
        @for (topic of topics(); track topic) {
          <div uiTagsInputTag [value]="topic">
            <div uiTagsInputTagContent>
              <span uiTagsInputTagText></span>
              <button uiTagsInputTagRemove></button>
            </div>
          </div>
        }
      </div>
      <input uiTagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
    </div>
  `,
})
export default class Example {
  readonly topics = signal(['react', 'vue', 'svelte'])
}
