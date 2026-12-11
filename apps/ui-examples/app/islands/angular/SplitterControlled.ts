import { Component, signal } from '@angular/core'
import { Splitter, type SplitterValueChangeEvent } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-controlled-example',
  imports: [Splitter],
  template: `
    <div class="stack splitter-example">
      <div
        hamurSplitterRoot
        class="splitter"
        [value]="value()"
        (valueChange)="onValueChange($event)"
      >
        <div
          hamurSplitterPanel
          value="code"
          aria-label="Code"
          [minSize]="20"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Code</p>
          </div>
        </div>
        <div hamurSplitterSeparator class="splitter-separator"></div>
        <div
          hamurSplitterPanel
          value="preview"
          aria-label="Preview"
          [minSize]="20"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Preview</p>
          </div>
        </div>
      </div>
      <div class="splitter-toolbar">
        @for (layout of layouts; track layout.code) {
          <button type="button" class="button" (click)="value.set(layout)">
            {{ layout.code }} / {{ layout.preview }}
          </button>
        }
      </div>
      <p class="muted">
        Code {{ round(value()['code']) }}% · Preview {{ round(value()['preview']) }}% ·
        {{ reason() }}
      </p>
    </div>
  `,
})
export default class Example {
  layouts = [
    { code: 30, preview: 70 },
    { code: 50, preview: 50 },
    { code: 70, preview: 30 },
  ]
  value = signal<Record<string, number>>({ code: 50, preview: 50 })
  reason = signal('none yet')
  round = Math.round
  onValueChange(event: SplitterValueChangeEvent) {
    this.value.set(event.value)
    this.reason.set(event.details.reason)
  }
}
