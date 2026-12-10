import { useMemo, useRef, useState } from 'react'
import type { TourStep } from '@hamur/ui-react/tour'
import { Button } from '@/components/ui/button'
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
} from '@/components/ui/tour'

interface Copy {
  title: string
  body: string
}

export default function TourControlledDemo() {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState('compose')
  const compose = useRef<HTMLButtonElement>(null)
  const archive = useRef<HTMLButtonElement>(null)
  const steps = useMemo<TourStep<Copy>[]>(
    () => [
      {
        id: 'compose',
        target: compose,
        data: { title: 'Compose', body: 'Write a new message.' },
      },
      {
        id: 'archive',
        target: archive,
        data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
      },
    ],
    [],
  )
  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex gap-2">
        <Button ref={compose} variant="outline">
          Compose
        </Button>
        <Button ref={archive} variant="outline">
          Archive
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={() => setOpen(true)}>Show me</Button>
        <p className="text-sm text-muted-foreground">
          {open ? 'Open' : 'Closed'} at {step}
        </p>
      </div>
      <Tour steps={steps} open={open} onOpenChange={setOpen} step={step} onStepChange={setStep}>
        {({ step: shown }) => (
          <TourPortal>
            <TourBackdrop />
            <TourSpotlight />
            <TourPositioner>
              <TourPopup>
                <TourArrow />
                <TourProgress />
                <TourTitle>{shown?.data?.title}</TourTitle>
                <TourDescription>{shown?.data?.body}</TourDescription>
                <div className="flex justify-end gap-2">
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
