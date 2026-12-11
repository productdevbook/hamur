import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { TagsInput } from '@hamur/ui-angular/tags-input'
import type { TagsInputRejection } from '@hamur/ui-angular/tags-input'

const MAX = 4

@Component({
  selector: 'tags-input-form-example',
  imports: [Field, Form, TagsInput],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="skills" class="field">
        <label hamurFieldLabel>Skills</label>
        <div
          hamurTagsInputRoot
          class="tags-input"
          [value]="skills()"
          [max]="max"
          required
          [validateTag]="validateTag"
          (valueChange)="onSkills($event.value)"
          (tagReject)="refused.set(explain($event.rejections[0]))"
        >
          <div hamurTagsInputList class="tags-input-list">
            @for (skill of skills(); track skill) {
              <div hamurTagsInputTag [value]="skill" class="tags-input-tag">
                <div hamurTagsInputTagContent class="tags-input-chip">
                  <span hamurTagsInputTagText class="tags-input-text"></span>
                  <button hamurTagsInputTagRemove class="tags-input-remove">
                    <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </button>
                </div>
              </div>
            }
          </div>
          <input hamurTagsInputInput class="tags-input-input" placeholder="e.g. typescript" />
        </div>
        <p hamurFieldDescription class="muted">
          Up to {{ max }} skills, in lowercase letters, digits and hyphens.
        </p>
        @if (refused()) {
          <p class="error">{{ refused() }}</p>
        }
        <div hamurFieldError class="error" match="valueMissing">Add at least one skill.</div>
      </div>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  max = MAX
  skills = signal<string[]>([])
  refused = signal('')
  submitted = signal('')

  validateTag = (text: string) =>
    /^[a-z][a-z0-9-]*$/.test(text) || 'Use lowercase letters, digits and hyphens.'

  onSkills(next: string[]) {
    this.skills.set(next)
    this.refused.set('')
  }

  explain(rejection: TagsInputRejection) {
    if (rejection.message) return rejection.message
    if (rejection.errors[0] === 'duplicate') return `${rejection.text} is already added.`
    return `No more than ${MAX} skills.`
  }

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
