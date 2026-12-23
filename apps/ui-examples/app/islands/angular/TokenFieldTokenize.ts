import { Component, signal } from '@angular/core'
import { TokenField } from '@hamur/ui-angular/token-field'

type Segment =
  | { type: 'text'; text: string }
  | { type: 'token'; text: string; kind?: string | undefined; value?: unknown }

const tokenize = (text: string): Segment[] =>
  text
    .split(/(?<=^|\s)(#[\p{L}\p{N}_-]+)/u)
    .map((part, index) =>
      index % 2 ? { type: 'token', text: part, kind: 'tag' } : { type: 'text', text: part },
    )

const tagsOf = (value: readonly Segment[]) =>
  value
    .filter((segment) => segment.type === 'token')
    .map((segment) => segment.text)
    .join(' ')

@Component({
  selector: 'token-field-tokenize-example',
  imports: [TokenField],
  template: `
    <ng-container
      hamurTokenFieldRoot
      placeholder="Write a note with #tags"
      multiline
      [tokenize]="tokenize"
      (valueChange)="onValueChange($event)"
    >
      <div class="field">
        <span class="select-label">Note</span>
        <div
          hamurTokenFieldInput
          class="token-field"
          aria-label="Note"
        ></div>
        <p class="muted">Tags: {{ tags() || 'none' }}</p>
      </div>
    </ng-container>
  `,
})
export default class Example {
  readonly tokenize = tokenize
  readonly tags = signal('')

  onValueChange({ value }: { value: readonly Segment[] }) {
    this.tags.set(tagsOf(value))
  }
}
