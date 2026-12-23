import { Citation } from '@hamur/ui-react/citation'

const notes = [
  { id: 'note-element', title: 'HTML has no footnote element.' },
  { id: 'note-link', title: 'A link in superscript is the form the standard suggests.' },
]
const references = ['note-element', 'note-link', 'note-element']

export default function CitationFootnoteExample() {
  return (
    <Citation.Root sources={notes} references={references}>
      <div className="citation-demo">
        <p className="citation-answer">
          The platform has no element for a footnote
          <sup>
            <Citation.NoteRef className="citation-note" source="note-element" occurrence={1} />
          </sup>
          , so a page links to a list
          <sup>
            <Citation.NoteRef className="citation-note" source="note-link" />
          </sup>
          . The list links back to each place that cites it
          <sup>
            <Citation.NoteRef className="citation-note" source="note-element" occurrence={2} />
          </sup>
          .
        </p>
        <Citation.List className="citation-list">
          {notes.map((note) => (
            <Citation.ListItem key={note.id} className="citation-entry" source={note.id}>
              {note.title} <Citation.BackLink className="citation-link" reference={1} />
              <Citation.BackLink className="citation-link" reference={2} />
            </Citation.ListItem>
          ))}
        </Citation.List>
      </div>
    </Citation.Root>
  )
}
