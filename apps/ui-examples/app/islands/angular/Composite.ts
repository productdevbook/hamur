import { Component, signal } from '@angular/core'
import { Composite } from '@hamur/ui-angular/composite'

@Component({
  selector: 'composite-example',
  imports: [Composite],
  template: `
    <div class="stack">
      <div
        hamurCompositeRoot
        class="toolbar"
        role="toolbar"
        aria-label="Text formatting"
        orientation="horizontal"
        enableHomeAndEndKeys
      >
        <button hamurCompositeItem type="button" class="toolbar-button" (click)="last.set('Bold')">
          Bold
        </button>
        <button
          hamurCompositeItem
          type="button"
          class="toolbar-button"
          (click)="last.set('Italic')"
        >
          Italic
        </button>
        <button
          hamurCompositeItem
          type="button"
          class="toolbar-button"
          (click)="last.set('Underline')"
        >
          Underline
        </button>
        <button hamurCompositeItem type="button" class="toolbar-button" [disabled]="true">
          Strike
        </button>
        <input hamurCompositeItem class="input toolbar-input" aria-label="Font size" value="14" />
      </div>
      <p class="muted">Last pressed: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  last = signal('nothing yet')
}
