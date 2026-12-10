import { Component, ElementRef, signal, viewChild } from '@angular/core'
import type { TourStep } from '@hamur/ui-angular/tour'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Tour,
  TourArrow,
  TourBackdrop,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSpotlight,
  TourTitle,
} from '@hamur/ui/angular/tour/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'ui-tour-controlled-demo',
  imports: [
    Button,
    Tour,
    TourArrow,
    TourBackdrop,
    TourDescription,
    TourNext,
    TourPopup,
    TourPortal,
    TourPositioner,
    TourPrevious,
    TourProgress,
    TourSpotlight,
    TourTitle,
  ],
  template: `
    <div #page class="flex flex-col items-start gap-4">
      <div class="flex gap-2">
        <button uiButton data-target="compose" variant="outline">Compose</button>
        <button uiButton data-target="archive" variant="outline">Archive</button>
      </div>
      <div class="flex items-center gap-3">
        <button uiButton (click)="open.set(true)">Show me</button>
        <p class="text-sm text-muted-foreground">
          {{ open() ? 'Open' : 'Closed' }} at {{ step() }}
        </p>
      </div>
      <ng-container
        uiTour
        [steps]="steps"
        [open]="open()"
        (openChange)="open.set($event.open)"
        [step]="step()"
        (stepChange)="step.set($event.step)"
        #tour="hamurTourRoot"
      >
        <ng-template uiTourPortal>
          <div uiTourBackdrop></div>
          <div uiTourSpotlight></div>
          <div uiTourPositioner>
            <div uiTourPopup>
              <div uiTourArrow></div>
              <span uiTourProgress></span>
              <h2 uiTourTitle>{{ copy(tour.step())?.title }}</h2>
              <p uiTourDescription>{{ copy(tour.step())?.body }}</p>
              <div class="flex justify-end gap-2">
                <button uiTourPrevious></button>
                <button uiTourNext></button>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  readonly open = signal(false)
  readonly step = signal('compose')
  private readonly page = viewChild<ElementRef<HTMLDivElement>>('page')
  private target = (name: string) => () =>
    this.page()?.nativeElement.querySelector(`[data-target="${name}"]`) ?? null
  readonly steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: this.target('compose'),
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'archive',
      target: this.target('archive'),
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  readonly copy = (step: TourStep | null) => step?.data as Copy | undefined
}
