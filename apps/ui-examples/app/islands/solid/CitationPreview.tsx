import { Citation } from '@hamur/ui-solid/citation'
import { PreviewCard } from '@hamur/ui-solid/preview-card'

const notes = [
  { id: 'note-element', title: 'HTML has no footnote element.' },
  { id: 'note-link', title: 'A link in superscript is the form the standard suggests.' },
]

const marker = (props: Record<string, unknown>) => (
  <Citation.NoteRef {...props} class="citation-note" source="note-element" />
)

export default function CitationPreviewExample() {
  return (
    <Citation.Root sources={notes}>
      <div class="citation-demo">
        <p class="citation-answer">
          The platform has no element for a footnote
          <sup>
            <PreviewCard.Root>
              <PreviewCard.Trigger render={marker} />
              <PreviewCard.Portal>
                <PreviewCard.Positioner sideOffset={8}>
                  <PreviewCard.Popup class="citation-popup">{notes[0].title}</PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          </sup>
          . Its note can be read where it stands.
        </p>
        <Citation.List class="citation-list">
          <Citation.ListItem class="citation-entry" source="note-element">
            {notes[0].title} <Citation.BackLink class="citation-link" />
          </Citation.ListItem>
        </Citation.List>
      </div>
    </Citation.Root>
  )
}
