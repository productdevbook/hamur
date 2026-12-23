import { Component } from '@angular/core'
import { Citation } from '@hamur/ui-angular/citation'

@Component({
  selector: 'citation-footnote-example',
  imports: [Citation],
  template: `
    <ng-container hamurCitationRoot [sources]="notes" [references]="references">
      <div class="citation-demo">
        <p class="citation-answer">
          The platform has no element for a footnote<sup
            ><a
              hamurCitationNoteRef
              class="citation-note"
              source="note-element"
              [occurrence]="1"
            ></a></sup
          >, so a page links to a list<sup
            ><a hamurCitationNoteRef class="citation-note" source="note-link"></a></sup
          >. The list links back to each place that cites it<sup
            ><a
              hamurCitationNoteRef
              class="citation-note"
              source="note-element"
              [occurrence]="2"
            ></a></sup
          >.
        </p>
        <ol hamurCitationList class="citation-list">
          @for (note of notes; track note.id) {
            <li hamurCitationListItem class="citation-entry" [source]="note.id">
              {{ note.title }}
              <a hamurCitationBackLink class="citation-link" [reference]="1"></a>
              <a hamurCitationBackLink class="citation-link" [reference]="2"></a>
            </li>
          }
        </ol>
      </div>
    </ng-container>
  `,
})
export default class Example {
  notes = [
    { id: 'note-element', title: 'HTML has no footnote element.' },
    { id: 'note-link', title: 'A link in superscript is the form the standard suggests.' },
  ]
  references = ['note-element', 'note-link', 'note-element']
}
