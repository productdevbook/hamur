import { Component } from '@angular/core'
import { Citation } from '@hamur/ui-angular/citation'
import { PreviewCard } from '@hamur/ui-angular/preview-card'

@Component({
  selector: 'citation-preview-example',
  imports: [Citation, PreviewCard],
  template: `
    <ng-container hamurCitationRoot [sources]="notes">
      <div class="citation-demo">
        <p class="citation-answer">
          The platform has no element for a footnote<sup>
            <ng-container hamurPreviewCardRoot>
              <a
                hamurPreviewCardTrigger
                hamurCitationNoteRef
                class="citation-note"
                source="note-element"
              ></a>
              <ng-template hamurPreviewCardPortal>
                <div hamurPreviewCardPositioner [sideOffset]="8">
                  <div hamurPreviewCardPopup class="citation-popup">{{ notes[0].title }}</div>
                </div>
              </ng-template>
            </ng-container> </sup
          >. Its note can be read where it stands.
        </p>
        <ol hamurCitationList class="citation-list">
          <li hamurCitationListItem class="citation-entry" source="note-element">
            {{ notes[0].title }} <a hamurCitationBackLink class="citation-link"></a>
          </li>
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
}
