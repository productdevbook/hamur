import { Component } from '@angular/core'
import { Toggle } from '@hamur/ui/angular/toggle/toggle'

@Component({
  selector: 'ui-toggle-demo',
  imports: [Toggle],
  template: `
    <button uiToggle aria-label="Toggle bookmark" size="sm" variant="outline">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
      </svg>
      Bookmark
    </button>
  `,
})
export default class Example {}
