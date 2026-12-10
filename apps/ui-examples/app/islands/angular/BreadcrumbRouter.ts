import { Component, computed, signal } from '@angular/core'
import { Breadcrumb } from '@hamur/ui-angular/breadcrumb'

const routes = [
  { label: 'Home', path: '/' },
  { label: 'Projects', path: '/projects' },
  { label: 'Base UI', path: '/projects/base-ui' },
  { label: 'Settings', path: '/projects/base-ui/settings' },
]

@Component({
  selector: 'breadcrumb-router-example',
  imports: [Breadcrumb],
  template: `
    <div class="stack">
      <nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList class="breadcrumb-list">
          @for (route of trail(); track route.path; let first = $first, last = $last) {
            @if (!first) {
              <li hamurBreadcrumbSeparator class="breadcrumb-separator"></li>
            }
            <li hamurBreadcrumbItem class="breadcrumb-item">
              <a
                hamurBreadcrumbLink
                class="breadcrumb-link"
                [href]="route.path"
                [active]="last"
                (click)="navigate($event, route.path)"
                >{{ route.label }}</a
              >
            </li>
          }
        </ol>
      </nav>
      <p class="muted">Route {{ path() }}</p>
      <div>
        <button type="button" class="button" (click)="path.set(deepest)">Open Settings</button>
      </div>
    </div>
  `,
})
export default class Example {
  deepest = routes[routes.length - 1].path
  path = signal(this.deepest)
  trail = computed(() =>
    routes.slice(0, routes.findIndex((route) => route.path === this.path()) + 1),
  )
  navigate(event: MouseEvent, to: string) {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.path.set(to)
  }
}
