import { Component, signal } from '@angular/core'
import { Toolbar } from '@hamur/ui-angular/toolbar'

@Component({
  selector: 'toolbar-example',
  imports: [Toolbar],
  template: `
    <div class="stack">
      <div hamurToolbarRoot class="toolbar" aria-label="Formatting">
        <div hamurToolbarGroup class="toolbar-group" aria-label="Text style">
          <button hamurToolbarButton class="toolbar-button" (click)="last.set('Bold')">Bold</button>
          <button hamurToolbarButton class="toolbar-button" (click)="last.set('Italic')">
            Italic
          </button>
        </div>
        <div hamurToolbarSeparator class="toolbar-separator"></div>
        <button
          hamurToolbarButton
          class="toolbar-button"
          [disabled]="true"
          (click)="last.set('Strike')"
        >
          Strike
        </button>
        <div hamurToolbarSeparator class="toolbar-separator"></div>
        <input hamurToolbarInput class="input toolbar-input" aria-label="Font size" value="14" />
        <a hamurToolbarLink class="toolbar-link" href="#toolbar">Edited 51m ago</a>
      </div>
      <p class="muted">Last pressed: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  last = signal('nothing yet')
}
