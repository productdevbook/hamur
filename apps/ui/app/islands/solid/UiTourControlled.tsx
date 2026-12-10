import { createSignal } from 'solid-js'
import type { TourStep } from '@hamur/ui-solid/tour'
import { Button } from '@hamur/ui/solid/button'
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
} from '@hamur/ui/solid/tour'

interface Copy {
  title: string
  body: string
}

export default function TourControlledDemo() {
  const [open, setOpen] = createSignal(false)
  const [step, setStep] = createSignal('compose')
  let page: HTMLDivElement | undefined
  const target = (name: string) => () => page?.querySelector(`[data-target="${name}"]`) ?? null
  const steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: target('compose'),
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'archive',
      target: target('archive'),
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  return (
    <div ref={(el: HTMLDivElement) => (page = el)} class="flex flex-col items-start gap-4">
      <div class="flex gap-2">
        <Button data-target="compose" variant="outline">
          Compose
        </Button>
        <Button data-target="archive" variant="outline">
          Archive
        </Button>
      </div>
      <div class="flex items-center gap-3">
        <Button onClick={() => setOpen(true)}>Show me</Button>
        <p class="text-sm text-muted-foreground">
          {open() ? 'Open' : 'Closed'} at {step()}
        </p>
      </div>
      <Tour
        steps={steps}
        open={open()}
        onOpenChange={(next) => setOpen(next)}
        step={step()}
        onStepChange={(id) => setStep(id)}
      >
        {(tour) => (
          <TourPortal>
            <TourBackdrop />
            <TourSpotlight />
            <TourPositioner>
              <TourPopup>
                <TourArrow />
                <TourProgress />
                <TourTitle>{tour.step?.data?.title}</TourTitle>
                <TourDescription>{tour.step?.data?.body}</TourDescription>
                <div class="flex justify-end gap-2">
                  <TourPrevious />
                  <TourNext />
                </div>
              </TourPopup>
            </TourPositioner>
          </TourPortal>
        )}
      </Tour>
    </div>
  )
}
