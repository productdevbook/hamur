import { Component, signal } from '@angular/core'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'

type Align = 'left' | 'center' | 'right'

@Component({
  selector: 'segment-group-controlled-example',
  imports: [SegmentGroup],
  template: `
    <div class="stack">
      <div class="row">
        <div
          hamurSegmentGroupRoot
          class="segment-group"
          aria-label="Text alignment"
          [value]="align()"
          (valueChange)="align.set($event.value)"
        >
          <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
          @for (alignment of alignments; track alignment.value) {
            <span
              hamurSegmentGroupItem
              class="segment-group-item segment-group-icon"
              [value]="alignment.value"
              [attr.aria-label]="alignment.label"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                @for (d of alignment.lines; track d) {
                  <path [attr.d]="d" />
                }
              </svg>
            </span>
          }
        </div>
        <button type="button" class="button segment-group-reset" (click)="align.set('left')">
          Reset
        </button>
      </div>
      <p class="segment-group-preview" [style.text-align]="align()">
        The quick brown fox jumps over the lazy dog.
      </p>
      <p class="muted segment-group-value">Alignment: {{ align() }}</p>
    </div>
  `,
})
export default class Example {
  alignments: { value: Align; label: string; lines: string[] }[] = [
    { value: 'left', label: 'Align left', lines: ['M4 6h16', 'M4 12h10', 'M4 18h14'] },
    { value: 'center', label: 'Align center', lines: ['M4 6h16', 'M7 12h10', 'M5 18h14'] },
    { value: 'right', label: 'Align right', lines: ['M4 6h16', 'M10 12h10', 'M6 18h14'] },
  ]
  align = signal<Align>('left')
}
