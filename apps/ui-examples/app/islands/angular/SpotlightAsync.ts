import { Component, signal } from '@angular/core'
import { Spotlight } from '@hamur/ui-angular/spotlight'

const pages = [
  'Getting started',
  'Installation',
  'Theming',
  'Dialog',
  'Popover',
  'Accessibility',
  'Keyboard shortcuts',
  'Server rendering',
]

// The search runs on a server: it answers after a pause and is dropped when the query moves on.
function searchPages(query: string, signal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(
      () => resolve(pages.filter((page) => page.toLowerCase().includes(query))),
      400,
    )
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

const countText = (count: number) => (count === 1 ? '1 result' : count + ' results')

@Component({
  selector: 'spotlight-async-example',
  imports: [Spotlight],
  template: `
    <ng-container
      hamurSpotlightRoot
      [items]="pages"
      [filteredItems]="results()"
      [filter]="null"
      [value]="query()"
      (valueChange)="search($event.value)"
    >
      <div class="stack">
        <div class="row">
          <button hamurSpotlightTrigger class="button">Search pages</button>
        </div>
        <p class="muted">Opened: {{ openedPage() ?? 'none' }}</p>
      </div>

      <ng-template hamurSpotlightPortal>
        <div hamurSpotlightBackdrop class="backdrop"></div>
        <div hamurSpotlightPopup class="dialog">
          <h2 hamurSpotlightTitle class="dialog-title">Search pages</h2>
          <p hamurSpotlightDescription class="muted">
            Results come from a server, so they arrive a moment after you stop typing.
          </p>
          <label class="field">
            <span class="select-label">Search pages</span>
            <input hamurSpotlightInput class="input" placeholder="Type a page name" />
          </label>
          <div class="spotlight-searching" role="status">{{ searching() ? 'Searching…' : '' }}</div>
          <div hamurSpotlightEmpty>
            <div class="combobox-empty">{{ searching() ? '' : 'No pages match your search.' }}</div>
          </div>
          <div hamurSpotlightList class="select-list">
            <ng-template hamurSpotlightCollection let-page>
              <div
                hamurSpotlightItem
                [value]="page"
                class="select-item plain"
                (click)="openedPage.set(page)"
              >
                {{ page }}
              </div>
            </ng-template>
          </div>
          <div hamurSpotlightStatus [delay]="600">
            <div class="combobox-status">{{ countText(results().length) }}</div>
          </div>
          <div class="actions">
            <button hamurSpotlightClose class="button">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly pages = pages
  readonly countText = countText
  readonly query = signal('')
  readonly results = signal<string[]>(pages)
  readonly searching = signal(false)
  readonly openedPage = signal<string | null>(null)
  private pending: AbortController | null = null

  search(next: string) {
    this.query.set(next)
    this.pending?.abort()
    const needle = next.trim().toLowerCase()
    if (!needle) {
      this.results.set(pages)
      this.searching.set(false)
      return
    }
    const controller = new AbortController()
    this.pending = controller
    this.searching.set(true)
    searchPages(needle, controller.signal).then(
      (found) => {
        this.results.set(found)
        this.searching.set(false)
      },
      () => {},
    )
  }
}
