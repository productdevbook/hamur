import { Component, ElementRef, viewChild } from '@angular/core'
import type { TourStep } from '@hamur/ui-angular/tour'
import { Button } from '@hamur/ui/angular/button/button'
import { Input } from '@hamur/ui/angular/input/input'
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
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
} from '@hamur/ui/angular/tour/tour'

interface Copy {
  title: string
  body: string
}

@Component({
  selector: 'ui-tour-demo',
  imports: [
    Button,
    Input,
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
    TourSkip,
    TourSpotlight,
    TourTitle,
    TourTrigger,
  ],
  template: `
    <div #page class="flex w-sm max-w-full flex-col gap-4">
      <div class="flex gap-2">
        <button uiButton data-target="upload" variant="outline">Upload</button>
        <input uiInput data-target="search" aria-label="Search files" placeholder="Search files" />
      </div>
      <ng-container uiTour [steps]="steps" #tour="hamurTourRoot">
        <button uiTourTrigger uiButton class="self-start">Start the tour</button>
        <ng-template uiTourPortal>
          <div uiTourBackdrop></div>
          <div uiTourSpotlight></div>
          <div uiTourPositioner>
            <div uiTourPopup>
              <div uiTourArrow></div>
              <span uiTourProgress></span>
              <h2 uiTourTitle>{{ copy(tour.step())?.title }}</h2>
              <p uiTourDescription>{{ copy(tour.step())?.body }}</p>
              <div class="flex gap-2">
                <button uiTourSkip class="mr-auto"></button>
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
  private readonly page = viewChild<ElementRef<HTMLDivElement>>('page')
  private target = (name: string) => () =>
    this.page()?.nativeElement.querySelector(`[data-target="${name}"]`) ?? null
  readonly steps: TourStep<Copy>[] = [
    { id: 'welcome', data: { title: 'Welcome', body: 'Two stops show you around.' } },
    {
      id: 'upload',
      target: this.target('upload'),
      data: { title: 'Upload', body: 'Add files from your computer.' },
    },
    {
      id: 'search',
      target: this.target('search'),
      data: { title: 'Search', body: 'Find a file by its name.' },
    },
  ]
  readonly copy = (step: TourStep | null) => step?.data as Copy | undefined
}
