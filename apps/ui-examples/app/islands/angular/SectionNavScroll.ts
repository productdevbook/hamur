import { Component, signal } from '@angular/core'
import { SectionNav } from '@hamur/ui-angular/section-nav'

@Component({
  selector: 'section-nav-scroll-example',
  imports: [SectionNav],
  template: `
    <div class="stack section-nav-frame section-nav-frame-narrow">
      <nav hamurSectionNavRoot class="section-nav" aria-label="Repository">
        <ul hamurSectionNavList class="section-nav-list section-nav-strip">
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
              </a>
            </li>
          }
          <li hamurSectionNavIndicator class="section-nav-indicator"></li>
        </ul>
      </nav>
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
  readonly active = signal('security')

  label(id: string | undefined) {
    return this.sections.find((section) => section.id === id)?.label
  }

  choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.active.set(id)
  }
}
