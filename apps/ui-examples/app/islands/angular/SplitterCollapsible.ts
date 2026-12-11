import { Component, signal } from '@angular/core'
import {
  Splitter,
  type SplitterRootActions,
  type SplitterValueChangeEvent,
} from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-collapsible-example',
  imports: [Splitter],
  template: `
    <div class="stack splitter-example">
      <div class="splitter-toolbar">
        <button
          type="button"
          class="button"
          [attr.aria-expanded]="!collapsed()"
          aria-controls="splitter-sidebar"
          (click)="toggle()"
        >
          Sidebar
        </button>
      </div>
      <div
        hamurSplitterRoot
        class="splitter splitter-collapsible"
        [actionsRef]="actions"
        (valueChange)="onValueChange($event)"
      >
        <div
          hamurSplitterPanel
          value="sidebar"
          id="splitter-sidebar"
          aria-label="Sidebar"
          [defaultSize]="35"
          [minSize]="30"
          collapsible
          [collapsedSize]="14"
          class="splitter-panel"
        >
          <nav class="splitter-nav" aria-label="Mail">
            @for (link of links; track link) {
              <a [href]="'#' + link.toLowerCase()" class="splitter-nav-item">
                <span class="splitter-nav-icon" aria-hidden="true"></span>
                <span class="splitter-nav-label">{{ link }}</span>
              </a>
            }
          </nav>
        </div>
        <div hamurSplitterSeparator class="splitter-separator"></div>
        <div
          hamurSplitterPanel
          value="main"
          aria-label="Main"
          [minSize]="40"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Main</p>
            <p class="muted">
              Enter or a double-click on the line collapses the sidebar to a rail.
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  links = ['Inbox', 'Drafts', 'Sent']
  actions: { current: SplitterRootActions | null } = { current: null }
  collapsed = signal(false)
  onValueChange(event: SplitterValueChangeEvent) {
    this.collapsed.set(event.value.sidebar < 30)
  }
  toggle() {
    if (this.collapsed()) this.actions.current?.expand('sidebar')
    else this.actions.current?.collapse('sidebar')
  }
}
