import { Component, ElementRef, signal, viewChild } from '@angular/core'
import { Tour, type TourRootActions, type TourStep } from '@hamur/ui-angular/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'tour-controlled-example',
  imports: [Tour],
  template: `
    <div class="tour-page">
      <ol class="tour-steps" aria-label="Tour steps">
        @for (item of steps; track item.id) {
          <li>
            <button
              type="button"
              class="tour-step"
              [attr.aria-current]="item.id === step() ? 'step' : null"
              (click)="show(item.id)"
            >
              {{ item.data?.title }}
            </button>
          </li>
        }
      </ol>
      <div class="tour-toolbar">
        <button type="button" class="button" (click)="actionsRef.current?.start('compose')">
          Restart
        </button>
        <p class="muted">{{ open() ? 'Open' : 'Closed' }}. Step: {{ step() }}.</p>
      </div>
      <div class="tour-toolbar">
        <button #compose type="button" class="button">Compose</button>
        <button #labels type="button" class="button">Labels</button>
        <button #archive type="button" class="button">Archive</button>
      </div>
      <ng-container
        hamurTourRoot
        #tour="hamurTourRoot"
        [steps]="steps"
        [open]="open()"
        (openChange)="open.set($event.open)"
        [step]="step()"
        (stepChange)="step.set($event.step)"
        [actionsRef]="actionsRef"
        [modal]="false"
      >
        <ng-template hamurTourPortal>
          <div hamurTourSpotlight class="tour-spotlight"></div>
          <div hamurTourPositioner class="tour-positioner">
            <div hamurTourPopup class="popover tour-popup">
              <div hamurTourArrow class="arrow"></div>
              <div class="tour-head">
                <span hamurTourProgress class="tour-progress"></span>
                <button hamurTourClose class="tour-close" aria-label="Close tour">
                  <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
              <h2 hamurTourTitle class="popover-title">{{ copy(tour.step())?.title }}</h2>
              <p hamurTourDescription class="muted">{{ copy(tour.step())?.body }}</p>
              <div class="tour-footer">
                <button hamurTourPrevious class="button"></button>
                <button hamurTourNext class="button"></button>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  open = signal(false)
  step = signal('compose')
  actionsRef: { current: TourRootActions | null } = { current: null }
  private compose = viewChild<ElementRef<HTMLButtonElement>>('compose')
  private labels = viewChild<ElementRef<HTMLButtonElement>>('labels')
  private archive = viewChild<ElementRef<HTMLButtonElement>>('archive')
  steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: () => this.compose()?.nativeElement ?? null,
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'labels',
      target: () => this.labels()?.nativeElement ?? null,
      data: { title: 'Labels', body: 'Sort messages under labels of your own.' },
    },
    {
      id: 'archive',
      target: () => this.archive()?.nativeElement ?? null,
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  copy = (shown: TourStep | null) => shown?.data as Copy | undefined
  show(id: string) {
    this.step.set(id)
    this.open.set(true)
  }
}
