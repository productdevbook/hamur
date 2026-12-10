import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { OverflowList } from '@hamur/ui-angular/overflow-list'

@Component({
  selector: 'overflow-list-max-example',
  imports: [Menu, OverflowList],
  template: `
    <div class="stack">
      <div class="overflow-list-frame overflow-list-wide">
        <div
          hamurOverflowListRoot
          #list="hamurOverflowListRoot"
          class="overflow-list"
          [labels]="labels"
          [maxVisibleItems]="max()"
        >
          @for (photo of photos; track photo) {
            <div hamurOverflowListItem [value]="photo" class="overflow-list-chip">{{ photo }}</div>
          }
          <div
            hamurOverflowListIndicator
            #indicator="hamurOverflowListIndicator"
            class="overflow-list-indicator"
          >
            <ng-container hamurMenuRoot>
              <button hamurMenuTrigger class="button" [attr.aria-label]="indicator.state().label">
                {{ indicator.state().hiddenCount }} more
              </button>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner [sideOffset]="6">
                  <div hamurMenuPopup class="menu">
                    @for (entry of list.hiddenItems(); track entry.index) {
                      <div hamurMenuItem class="menu-item">{{ entry.value }}</div>
                    }
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </div>
      <div class="overflow-list-controls">
        <button type="button" class="button" [disabled]="max() <= 1" (click)="max.set(max() - 1)">
          Show fewer
        </button>
        <button
          type="button"
          class="button"
          [disabled]="max() >= photos.length"
          (click)="max.set(max() + 1)"
        >
          Show more
        </button>
      </div>
      <p class="muted">Showing at most {{ max() }} of 7 photos.</p>
    </div>
  `,
})
export default class Example {
  labels = { indicator: '{count} more items' }
  photos = ['Beach', 'Forest', 'Harbor', 'Market', 'Station', 'Summit', 'Bridge']
  max = signal(3)
}
