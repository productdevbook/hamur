import { Component, signal } from '@angular/core'
import { OverflowList } from '@hamur/ui-angular/overflow-list'
import { Popover } from '@hamur/ui-angular/popover'
import { SectionNav } from '@hamur/ui-angular/section-nav'

@Component({
  selector: 'section-nav-more-example',
  imports: [OverflowList, Popover, SectionNav],
  template: `
    <div class="stack">
      <div class="section-nav-frame section-nav-frame-resize">
        <nav hamurSectionNavRoot class="section-nav" aria-label="Repository">
          <ul
            hamurSectionNavList
            hamurOverflowListRoot
            #list="hamurOverflowListRoot"
            class="section-nav-list section-nav-list-more"
          >
            @for (section of sections; track section.id) {
              <li
                hamurSectionNavItem
                hamurOverflowListItem
                [value]="section.id"
                [pinned]="section.id === active()"
                class="section-nav-item"
              >
                <a
                  hamurSectionNavLink
                  class="section-nav-link"
                  [href]="'#' + section.id"
                  [active]="section.id === active()"
                  (click)="choose($event, section.id)"
                >
                  {{ section.label }}
                </a>
              </li>
            }
            <li
              hamurOverflowListIndicator
              #indicator="hamurOverflowListIndicator"
              class="section-nav-more"
            >
              <ng-container hamurPopoverRoot [open]="open()" (openChange)="open.set($event.open)">
                <button
                  hamurPopoverTrigger
                  class="section-nav-more-button"
                  [attr.aria-label]="indicator.state().label"
                >
                  More
                </button>
                <ng-template hamurPopoverPortal>
                  <div hamurPopoverPositioner [sideOffset]="6" align="end">
                    <div hamurPopoverPopup class="section-nav-popover" aria-label="More sections">
                      <ul class="section-nav-more-list">
                        @for (entry of list.hiddenItems(); track entry.index) {
                          <li>
                            <a
                              class="section-nav-more-link"
                              [href]="'#' + entry.value"
                              (click)="choose($event, entry.value ?? ''); open.set(false)"
                            >
                              {{ label(entry.value) }}
                            </a>
                          </li>
                        }
                      </ul>
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            </li>
            <li hamurSectionNavIndicator class="section-nav-indicator"></li>
          </ul>
        </nav>
      </div>
      <p class="muted">Showing: {{ label(active()) }}</p>
    </div>
  `,
})
export default class Example {
  readonly sections = [
    { id: 'source', label: 'Code' },
    { id: 'issues', label: 'Issues' },
    { id: 'pulls', label: 'Pull requests' },
    { id: 'runs', label: 'Actions' },
    { id: 'projects', label: 'Projects' },
    { id: 'wiki', label: 'Wiki' },
    { id: 'security', label: 'Security' },
    { id: 'settings', label: 'Settings' },
  ]
  readonly active = signal('source')
  readonly open = signal(false)

  label(id: string | undefined) {
    return this.sections.find((section) => section.id === id)?.label
  }

  choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.active.set(id)
  }
}
