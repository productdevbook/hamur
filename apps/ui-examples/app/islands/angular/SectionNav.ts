import { Component, signal } from '@angular/core'
import { SectionNav } from '@hamur/ui-angular/section-nav'

@Component({
  selector: 'section-nav-example',
  imports: [SectionNav],
  template: `
    <div class="stack section-nav-frame">
      <nav hamurSectionNavRoot class="section-nav" aria-label="Repository">
        <ul hamurSectionNavList class="section-nav-list">
          @for (section of sections; track section.id) {
            <li hamurSectionNavItem class="section-nav-item">
              <a
                hamurSectionNavLink
                class="section-nav-link"
                [href]="'#' + section.id"
                [active]="section.id === active()"
                (click)="choose($event, section.id)"
              >
                {{ section.label }}
                @if (section.count > 0) {
                  <span class="section-nav-count"
                    >{{ section.count }}<span class="section-nav-sr"> open</span></span
                  >
                }
              </a>
            </li>
          }
          <li
            hamurSectionNavIndicator
            class="section-nav-indicator"
            [renderBeforeHydration]="true"
          ></li>
        </ul>
      </nav>
      <p class="muted">Showing: {{ label(active()) }}</p>
    </div>
  `,
})
export default class Example {
  readonly sections = [
    { id: 'source', label: 'Code', count: 0 },
    { id: 'issues', label: 'Issues', count: 12 },
    { id: 'pulls', label: 'Pull requests', count: 3 },
    { id: 'settings', label: 'Settings', count: 0 },
  ]
  readonly active = signal('source')

  label(id: string | undefined) {
    return this.sections.find((section) => section.id === id)?.label
  }

  choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.active.set(id)
  }
}
