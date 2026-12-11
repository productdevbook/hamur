import { Component } from '@angular/core'
import { VisuallyHidden } from '@hamur/ui-angular/visually-hidden'

@Component({
  selector: 'visually-hidden-example',
  imports: [VisuallyHidden],
  template: `
    <div class="stack vh-frame">
      <div class="vh-row">
        <button type="button" class="icon-button">
          <svg class="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <span hamurVisuallyHidden>Search</span>
        </button>
        <button type="button" class="icon-button">
          <svg class="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 5h12M2 11h12" />
            <circle cx="5" cy="5" r="1.6" />
            <circle cx="11" cy="11" r="1.6" />
          </svg>
          <span hamurVisuallyHidden>Settings</span>
        </button>
        <button type="button" class="icon-button">
          <svg class="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" />
          </svg>
          <span hamurVisuallyHidden>Delete</span>
        </button>
      </div>
      <p class="muted">Each button shows an icon; a screen reader reads its hidden name.</p>
    </div>
  `,
})
export default class Example {}
