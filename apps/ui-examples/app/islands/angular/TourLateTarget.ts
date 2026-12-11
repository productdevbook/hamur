import { Component, ElementRef, type OnDestroy, signal, viewChild } from '@angular/core'
import { Tour, type TourStep } from '@hamur/ui-angular/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'tour-late-target-example',
  imports: [Tour],
  template: `
    <div class="tour-page">
      <div class="tour-toolbar">
        <button #load type="button" class="button" (click)="startLoading()">Load report</button>
      </div>
      @if (report() === 'loaded') {
        <div #chart class="tour-chart" role="img" aria-label="Revenue by month">
          @for (height of bars; track $index) {
            <span class="tour-bar" [style.height.%]="height"></span>
          }
        </div>
      } @else {
        <p class="muted">
          {{ report() === 'loading' ? 'Loading the chart…' : 'No report loaded.' }}
        </p>
      }
      <ng-container
        hamurTourRoot
        #tour="hamurTourRoot"
        [steps]="steps"
        (openChange)="onOpenChange($event.open)"
        (stepChange)="onStepChange($event.step)"
      >
        <button hamurTourTrigger class="button">Show me around</button>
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
export default class Example implements OnDestroy {
  bars = [40, 65, 50, 80, 95, 70]
  report = signal<'none' | 'loading' | 'loaded'>('none')
  private timeout: ReturnType<typeof setTimeout> | undefined
  private load = viewChild<ElementRef<HTMLButtonElement>>('load')
  private chart = viewChild<ElementRef<HTMLDivElement>>('chart')
  steps: TourStep<Copy>[] = [
    {
      id: 'load',
      target: () => this.load()?.nativeElement ?? null,
      data: {
        title: 'Load a report',
        body: 'Next loads the report; the tour waits for its chart.',
      },
    },
    {
      id: 'chart',
      target: () => this.chart()?.nativeElement ?? null,
      data: { title: 'Revenue by month', body: 'Each bar is one month of the last half year.' },
    },
  ]
  copy = (step: TourStep | null) => step?.data as Copy | undefined
  startLoading() {
    if (this.report() !== 'none') return
    this.report.set('loading')
    this.timeout = setTimeout(() => this.report.set('loaded'), 1500)
  }
  onOpenChange(open: boolean) {
    if (!open) return
    clearTimeout(this.timeout)
    this.report.set('none')
  }
  onStepChange(id: string) {
    if (id === 'chart') this.startLoading()
  }
  ngOnDestroy() {
    clearTimeout(this.timeout)
  }
}
