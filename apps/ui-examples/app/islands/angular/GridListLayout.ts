import { Component } from '@angular/core'
import { GridList } from '@hamur/ui-angular/grid-list'

@Component({
  selector: 'grid-list-layout-example',
  imports: [GridList],
  template: `
    <div
      hamurGridListRoot
      class="grid-list grid-list-cards"
      aria-label="Albums"
      layout="grid"
      selectable
      defaultValue="forest"
    >
      @for (album of albums; track album.value) {
        <div hamurGridListItem [value]="album.value" class="grid-list-item">
          <div hamurGridListItemContent class="grid-list-cell grid-list-card">
            <span class="grid-list-cover" aria-hidden="true"></span>
            <span hamurGridListItemText class="grid-list-text">{{ album.name }}</span>
            <span hamurGridListItemDescription class="grid-list-description">{{
              album.count
            }}</span>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  readonly albums = [
    { value: 'dawn', name: 'Dawn', count: '24 photos' },
    { value: 'harbor', name: 'Harbor', count: '18 photos' },
    { value: 'forest', name: 'Forest', count: '41 photos' },
    { value: 'desert', name: 'Desert', count: '12 photos' },
    { value: 'city', name: 'City', count: '57 photos' },
    { value: 'snow', name: 'Snow', count: '9 photos' },
    { value: 'garden', name: 'Garden', count: '33 photos' },
    { value: 'coast', name: 'Coast', count: '27 photos' },
  ]
}
