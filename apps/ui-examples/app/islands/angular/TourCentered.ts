import { Component, ElementRef, viewChild } from '@angular/core'
import { Tour, type TourStep } from '@hamur/ui-angular/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'tour-centered-example',
  imports: [Tour],
  template: `
    <div class="tour-page">
      <div class="tour-toolbar">
        <button #upload type="button" class="button">Upload</button>
        <input
          #filter
          class="input tour-search"
          aria-label="Filter files"
          placeholder="Filter files"
        />
      </div>
      <ng-container hamurTourRoot #tour="hamurTourRoot" [steps]="steps">
        <button hamurTourTrigger class="button">Start the tour</button>
        <ng-template hamurTourPortal>
          <div hamurTourBackdrop class="backdrop"></div>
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
  private upload = viewChild<ElementRef<HTMLButtonElement>>('upload')
  private filter = viewChild<ElementRef<HTMLInputElement>>('filter')
  steps: TourStep<Copy>[] = [
    {
      id: 'welcome',
      target: null,
      data: { title: 'Welcome to Files', body: 'Three steps show you where things are.' },
    },
    {
      id: 'upload',
      target: () => this.upload()?.nativeElement ?? null,
      data: { title: 'Upload files', body: 'Add files from your computer.' },
    },
    {
      id: 'filter',
      target: () => this.filter()?.nativeElement ?? null,
      data: { title: 'Filter the list', body: 'Type part of a name to narrow the list.' },
    },
  ]
  copy = (step: TourStep | null) => step?.data as Copy | undefined
}
