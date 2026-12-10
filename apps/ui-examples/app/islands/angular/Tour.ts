import { Component, ElementRef, viewChild } from '@angular/core'
import { Tour, type TourStep } from '@hamur/ui-angular/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'tour-example',
  imports: [Tour],
  template: `
    <div class="tour-page">
      <div class="tour-toolbar">
        <button #newFile type="button" class="button">New file</button>
        <input
          #search
          class="input tour-search"
          aria-label="Search files"
          placeholder="Search files"
        />
      </div>
      <section #settings class="tour-settings" aria-label="Settings">
        <label class="row"><input type="checkbox" checked />Autosave</label>
        <label class="row"><input type="checkbox" />Share with my team</label>
      </section>
      <ng-container hamurTourRoot #tour="hamurTourRoot" [steps]="steps">
        <button hamurTourTrigger class="button">Take the tour</button>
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
                <button hamurTourSkip class="tour-skip"></button>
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
  private newFile = viewChild<ElementRef<HTMLButtonElement>>('newFile')
  private search = viewChild<ElementRef<HTMLInputElement>>('search')
  private settings = viewChild<ElementRef<HTMLElement>>('settings')
  steps: TourStep<Copy>[] = [
    {
      id: 'new-file',
      target: () => this.newFile()?.nativeElement ?? null,
      data: { title: 'Create a file', body: 'Start a blank document from the toolbar.' },
    },
    {
      id: 'search',
      target: () => this.search()?.nativeElement ?? null,
      data: { title: 'Find anything', body: 'Search file names and their contents.' },
    },
    {
      id: 'settings',
      target: () => this.settings()?.nativeElement ?? null,
      side: 'top',
      data: { title: 'Your settings', body: 'Turn autosave and sharing on or off here.' },
    },
  ]
  copy = (step: TourStep | null) => step?.data as Copy | undefined
}
