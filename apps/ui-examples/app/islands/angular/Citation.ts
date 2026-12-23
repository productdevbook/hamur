import { Component } from '@angular/core'
import { Citation } from '@hamur/ui-angular/citation'

@Component({
  selector: 'citation-example',
  imports: [Citation],
  template: `
    <ng-container hamurCitationRoot [sources]="sources" [references]="references">
      <div class="citation-demo">
        <p class="citation-answer">
          A footnote is a link in superscript that leads to its note and back.
          <button hamurCitationTrigger class="citation-marker" sources="html"></button> A preview
          that opens on hover must also open from the keyboard.
          <button hamurCitationTrigger class="citation-marker" [sources]="pair"></button>
        </p>
        <ol hamurCitationList class="citation-list">
          @for (source of sources; track source.id) {
            <li hamurCitationListItem class="citation-entry" [source]="source.id">
              <a class="citation-link" [href]="source.href">{{ source.title }}</a>
              <a hamurCitationBackLink class="citation-link"></a>
            </li>
          }
        </ol>
      </div>
      <ng-template hamurCitationPortal>
        <div hamurCitationPositioner [sideOffset]="8">
          <div hamurCitationPopup class="citation-popup">
            <div hamurCitationArrow class="citation-arrow"></div>
            <h2 hamurCitationTitle class="popover-title"></h2>
            @for (source of sources; track source.id) {
              <div hamurCitationPage [source]="source.id">
                <a class="citation-link" [href]="source.href">{{ source.title }}</a>
                <p class="muted">{{ source.excerpt }}</p>
              </div>
            }
            <div class="citation-pager">
              <button hamurCitationPrevious class="citation-control">‹</button>
              <button hamurCitationNext class="citation-control">›</button>
              <div hamurCitationStatus class="citation-status"></div>
            </div>
            <div class="citation-actions">
              <a hamurCitationListLink class="citation-link"></a>
              <button hamurCitationClose class="citation-control">Close</button>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  sources = [
    {
      id: 'html',
      title: 'HTML Living Standard',
      href: 'https://html.spec.whatwg.org/multipage/semantics-other.html',
      excerpt: 'HTML does not have a dedicated mechanism for marking up footnotes.',
    },
    {
      id: 'wcag',
      title: 'WCAG 2.2',
      href: 'https://www.w3.org/TR/WCAG22/',
      excerpt: 'Content shown on hover or focus can be dismissed, hovered and stays in place.',
    },
    {
      id: 'aria',
      title: 'WAI-ARIA 1.2',
      href: 'https://www.w3.org/TR/wai-aria-1.2/',
      excerpt: 'A window that takes over the page needs an accessible name.',
    },
  ]
  references = ['html', ['wcag', 'aria']]
  pair = ['wcag', 'aria']
}
