import { Component, signal } from '@angular/core'
import { Toolbar } from '@hamur/ui-angular/toolbar'

@Component({
  selector: 'toolbar-vertical-example',
  imports: [Toolbar],
  template: `
    <div class="stack">
      <div
        hamurToolbarRoot
        class="toolbar toolbar-vertical"
        aria-label="Drawing tools"
        orientation="vertical"
      >
        <div hamurToolbarGroup class="toolbar-group" aria-label="Tools">
          @for (name of tools; track name) {
            <button hamurToolbarButton class="toolbar-button" (click)="last.set(name)">
              {{ name }}
            </button>
          }
        </div>
        <div hamurToolbarSeparator class="toolbar-separator"></div>
        @for (name of zoom; track name) {
          <button hamurToolbarButton class="toolbar-button" (click)="last.set(name)">
            {{ name }}
          </button>
        }
      </div>
      <p class="muted">Last pressed: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  tools = ['Select', 'Pen', 'Eraser']
  zoom = ['Zoom in', 'Zoom out']
  last = signal('nothing yet')
}
