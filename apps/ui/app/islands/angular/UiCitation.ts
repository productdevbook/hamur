import { Component } from '@angular/core'
import {
  Citation,
  CitationBackLink,
  CitationClose,
  CitationList,
  CitationListItem,
  CitationListLink,
  CitationNext,
  CitationPage,
  CitationPopup,
  CitationPortal,
  CitationPositioner,
  CitationPrevious,
  CitationStatus,
  CitationTitle,
  CitationTrigger,
} from '@hamur/ui/angular/citation/citation'

@Component({
  selector: 'ui-citation-demo',
  imports: [
    Citation,
    CitationBackLink,
    CitationClose,
    CitationList,
    CitationListItem,
    CitationListLink,
    CitationNext,
    CitationPage,
    CitationPopup,
    CitationPortal,
    CitationPositioner,
    CitationPrevious,
    CitationStatus,
    CitationTitle,
    CitationTrigger,
  ],
  template: `
    <ng-container uiCitation [sources]="sources" [references]="references">
      <div class="w-80 max-w-full text-sm leading-relaxed">
        <p>
          People can navigate a page by its headings.
          <button uiCitationTrigger [sources]="pair"></button>
        </p>
        <ol uiCitationList>
          <li uiCitationListItem source="html">
            <a href="https://html.spec.whatwg.org/">HTML Living Standard</a
            ><a uiCitationBackLink></a>
          </li>
          <li uiCitationListItem source="wcag">
            <a href="https://www.w3.org/TR/WCAG22/">WCAG 2.2</a><a uiCitationBackLink></a>
          </li>
        </ol>
      </div>
      <ng-template uiCitationPortal>
        <div uiCitationPositioner [sideOffset]="8">
          <div uiCitationPopup>
            <h2 uiCitationTitle></h2>
            <div uiCitationPage source="html">
              Use heading levels to describe the structure of a document.
            </div>
            <div uiCitationPage source="wcag">
              Headings describe the topic or purpose of a section.
            </div>
            <div class="flex items-center gap-2">
              <button uiCitationPrevious>Previous</button><button uiCitationNext>Next</button>
              <div uiCitationStatus></div>
            </div>
            <div class="flex items-center justify-between">
              <a uiCitationListLink></a><button uiCitationClose>Close</button>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly sources = [
    { id: 'html', title: 'HTML Living Standard', href: 'https://html.spec.whatwg.org/' },
    { id: 'wcag', title: 'WCAG 2.2', href: 'https://www.w3.org/TR/WCAG22/' },
  ]
  readonly pair = ['html', 'wcag']
  readonly references = [this.pair]
}
