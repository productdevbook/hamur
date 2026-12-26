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
} from '@hamur/ui/react/citation'

const sources = [
  { id: 'html', title: 'HTML Living Standard', href: 'https://html.spec.whatwg.org/' },
  { id: 'wcag', title: 'WCAG 2.2', href: 'https://www.w3.org/TR/WCAG22/' },
]
const pair = ['html', 'wcag']
const references = [pair]
export default function CitationDemo() {
  return (
    <Citation sources={sources} references={references}>
      <div className="w-80 max-w-full text-sm leading-relaxed">
        <p>
          People can navigate a page by its headings. <CitationTrigger sources={pair} />
        </p>
        <CitationList>
          <CitationListItem source="html">
            <a href="https://html.spec.whatwg.org/">HTML Living Standard</a>
            <CitationBackLink />
          </CitationListItem>
          <CitationListItem source="wcag">
            <a href="https://www.w3.org/TR/WCAG22/">WCAG 2.2</a>
            <CitationBackLink />
          </CitationListItem>
        </CitationList>
      </div>
      <CitationPortal>
        <CitationPositioner sideOffset={8}>
          <CitationPopup>
            <CitationTitle />
            <CitationPage source="html">
              Use heading levels to describe the structure of a document.
            </CitationPage>
            <CitationPage source="wcag">
              Headings describe the topic or purpose of a section.
            </CitationPage>
            <div className="flex items-center gap-2">
              <CitationPrevious>Previous</CitationPrevious>
              <CitationNext>Next</CitationNext>
              <CitationStatus />
            </div>
            <div className="flex items-center justify-between">
              <CitationListLink />
              <CitationClose>Close</CitationClose>
            </div>
          </CitationPopup>
        </CitationPositioner>
      </CitationPortal>
    </Citation>
  )
}
