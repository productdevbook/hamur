import { Component, signal } from '@angular/core'
import {
  PreviewCard,
  createPreviewCardHandle,
  type PreviewCardOpenChangeEvent,
} from '@hamur/ui-angular/preview-card'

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
    width: 241,
    height: 240,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Braun_ABW30_%28schwarz%29.jpg/250px-Braun_ABW30_%28schwarz%29.jpg',
    alt: 'Braun ABW30',
    before: 'A ',
    term: 'design',
    after: ' is the concept or proposal for an object, process, or system.',
  },
  art: {
    width: 206,
    height: 240,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/MonaLisa_sfumato.jpeg/250px-MonaLisa_sfumato.jpeg',
    alt: 'Mona Lisa',
    before: '',
    term: 'Art',
    after:
      ' is a diverse range of cultural activity centered around works utilizing creative or imaginative talents, which are expected to evoke a worthwhile experience, generally through an expression of emotional power, conceptual ideas, technical proficiency, or beauty.',
  },
}

@Component({
  selector: 'preview-card-detached-triggers-controlled-example',
  imports: [PreviewCard],
  template: `
    <div>
      <div class="pc-container">
        <p class="preview-text">
          Discover
          <a
            hamurPreviewCardTrigger
            class="preview-link"
            [handle]="demoPreviewCard"
            href="https://en.wikipedia.org/wiki/Typography"
            id="trigger-1"
            payload="typography"
            >typography</a
          >,
          <a
            hamurPreviewCardTrigger
            class="preview-link"
            [handle]="demoPreviewCard"
            href="https://en.wikipedia.org/wiki/Industrial_design"
            id="trigger-2"
            payload="design"
            >design</a
          >, or
          <a
            hamurPreviewCardTrigger
            class="preview-link"
            [handle]="demoPreviewCard"
            href="https://en.wikipedia.org/wiki/Art"
            id="trigger-3"
            payload="art"
            >art</a
          >.
        </p>
        <button type="button" class="button" (click)="openProgrammatically()">
          Open programmatically
        </button>
      </div>

      <ng-container
        hamurPreviewCardRoot
        #card="hamurPreviewCardRoot"
        [handle]="demoPreviewCard"
        [open]="open()"
        [triggerId]="triggerId()"
        (openChange)="handleOpenChange($event)"
      >
        <ng-template hamurPreviewCardPortal>
          <div hamurPreviewCardPositioner [sideOffset]="8" class="pc-positioner">
            <div hamurPreviewCardPopup class="pc-popup">
              <div hamurPreviewCardArrow class="arrow"></div>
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
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  readonly demoPreviewCard = demoPreviewCard
  readonly open = signal(false)
  readonly triggerId = signal<string | null>(null)

  contentOf(payload: unknown) {
    return cardContents[payload as Card] as (typeof cardContents)[Card] | undefined
  }

  handleOpenChange({ open, details }: PreviewCardOpenChangeEvent) {
    this.open.set(open)
    this.triggerId.set(details.trigger?.id ?? null)
  }

  openProgrammatically() {
    this.triggerId.set('trigger-2')
    this.open.set(true)
  }
}
