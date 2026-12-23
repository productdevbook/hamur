import { Citation } from '@hamur/ui-react/citation'
import { PreviewCard } from '@hamur/ui-react/preview-card'

const notes = [
  { id: 'note-element', title: 'HTML has no footnote element.' },
  { id: 'note-link', title: 'A link in superscript is the form the standard suggests.' },
]

export default function CitationPreviewExample() {
  return (
    <Citation.Root sources={notes}>
      <div className="citation-demo">
        <p className="citation-answer">
          The platform has no element for a footnote
          <sup>
            <PreviewCard.Root>
              <PreviewCard.Trigger
                render={<Citation.NoteRef className="citation-note" source="note-element" />}
              />
              <PreviewCard.Portal>
                <PreviewCard.Positioner sideOffset={8}>
                  <PreviewCard.Popup className="citation-popup">{notes[0].title}</PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          </sup>
          . Its note can be read where it stands.
        </p>
        <Citation.List className="citation-list">
          <Citation.ListItem className="citation-entry" source="note-element">
            {notes[0].title} <Citation.BackLink className="citation-link" />
          </Citation.ListItem>
        </Citation.List>
      </div>
    </Citation.Root>
  )
}
