import { Component } from '@angular/core'
import { PreviewCard, createPreviewCardHandle } from '@hamur/ui-angular/preview-card'

type Card = 'typography' | 'design' | 'art'

const demoPreviewCard = createPreviewCardHandle<Card>()

const cardContents = {
  typography: {
    width: 224,
    height: 150,
    src: 'https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300',
    alt: 'Station Hofplein signage in Rotterdam, Netherlands',
    before: '',
    term: 'Typography',
    after: ' is the art and science of arranging type.',
  },
  design: {
    width: 250,
    height: 249,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Braun_ABW30_%28schwarz%29.jpg/250px-Braun_ABW30_%28schwarz%29.jpg',
    alt: 'Braun ABW30',
    before: 'A ',
    term: 'design',
    after: ' is the concept or proposal for an object, process, or system.',
  },
  art: {
    width: 250,
    height: 290,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/MonaLisa_sfumato.jpeg/250px-MonaLisa_sfumato.jpeg',
    alt: 'Mona Lisa',
    before: '',
    term: 'Art',
    after:
      ' is a diverse range of cultural activity centered around works utilizing creative or imaginative talents, which are expected to evoke a worthwhile experience, generally through an expression of emotional power, conceptual ideas, technical proficiency, or beauty.',
  },
}

@Component({
  selector: 'preview-card-detached-triggers-full-example',
  imports: [PreviewCard],
  template: `
    <div>
      <p class="preview-text">
        Discover
        <a
          hamurPreviewCardTrigger
          class="preview-link"
          [handle]="demoPreviewCard"
          href="https://en.wikipedia.org/wiki/Typography"
          payload="typography"
          >typography</a
        >,
        <a
          hamurPreviewCardTrigger
          class="preview-link"
          [handle]="demoPreviewCard"
          href="https://en.wikipedia.org/wiki/Design"
          payload="design"
          >design</a
        >, or
        <a
          hamurPreviewCardTrigger
          class="preview-link"
          [handle]="demoPreviewCard"
          href="https://en.wikipedia.org/wiki/Art"
          payload="art"
          >art</a
        >.
      </p>

      <ng-container hamurPreviewCardRoot #card="hamurPreviewCardRoot" [handle]="demoPreviewCard">
        <ng-template hamurPreviewCardPortal>
          <div hamurPreviewCardPositioner [sideOffset]="8" class="pc-positioner animated">
            <div hamurPreviewCardPopup class="pc-popup animated">
              <div hamurPreviewCardArrow class="arrow"></div>
              <div hamurPreviewCardViewport class="pc-viewport">
                @if (contentOf(card.payload()); as content) {
                  <div class="pc-content">
                    <img
                      [width]="content.width"
                      [height]="content.height"
                      class="pc-image"
                      [src]="content.src"
                      [alt]="content.alt"
                    />
                    <p class="pc-summary">
                      {{ content.before }}<strong>{{ content.term }}</strong
                      >{{ content.after }}
                    </p>
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  readonly demoPreviewCard = demoPreviewCard

  contentOf(payload: unknown) {
    return cardContents[payload as Card] as (typeof cardContents)[Card] | undefined
  }
}
