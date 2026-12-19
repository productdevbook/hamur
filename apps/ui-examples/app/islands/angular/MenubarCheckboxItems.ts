import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { Menubar } from '@hamur/ui-angular/menubar'

@Component({
  selector: 'menubar-checkbox-items-example',
  imports: [Menu, Menubar],
  template: `
    <div class="stack">
      <div hamurMenubar style="display: flex; gap: 4px">
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger class="button">File</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner [sideOffset]="6">
              <div hamurMenuPopup class="menu">
                <div hamurMenuItem class="menu-item">New file</div>
                <div hamurMenuItem class="menu-item">Save</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger class="button">View</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner [sideOffset]="6">
              <div hamurMenuPopup class="menu">
                @for (item of view; track item.label) {
                  <div
                    hamurMenuCheckboxItem
                    class="menu-choice"
                    [checked]="item.checked()"
                    (checkedChange)="item.checked.set($event.checked)"
                  >
                    <span hamurMenuCheckboxItemIndicator class="menu-choice-indicator">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path d="m2.5 8.5 4 4 7-9" />
                      </svg>
                    </span>
                    <span class="menu-choice-text">{{ item.label }}</span>
                  </div>
                }
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <p class="muted">Shown: {{ shown() }}</p>
    </div>
  `,
})
export default class Example {
  view = [
    { label: 'Status bar', checked: signal(true) },
    { label: 'Line numbers', checked: signal(true) },
    { label: 'Word wrap', checked: signal(false) },
  ]

  shown() {
    const names = this.view.filter((item) => item.checked()).map((item) => item.label)
    return names.length ? names.join(', ') : 'nothing'
  }
}
