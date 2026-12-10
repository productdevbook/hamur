import * as React from 'react'
import { Tour, type TourStep } from '@hamur/ui-react/tour'

interface Copy {
  title: string
  body: string
}

function XIcon() {
  return (
    <svg className="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TourControlledExample() {
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState('compose')
  const actionsRef = React.useRef<Tour.Root.Actions>(null)
  const compose = React.useRef<HTMLButtonElement>(null)
  const labels = React.useRef<HTMLButtonElement>(null)
  const archive = React.useRef<HTMLButtonElement>(null)
  const steps = React.useMemo<TourStep<Copy>[]>(
    () => [
      {
        id: 'compose',
        target: compose,
        data: { title: 'Compose', body: 'Write a new message.' },
      },
      {
        id: 'labels',
        target: labels,
        data: { title: 'Labels', body: 'Sort messages under labels of your own.' },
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
    <div className="tour-page">
      <ol className="tour-steps" aria-label="Tour steps">
        {steps.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="tour-step"
              aria-current={item.id === step ? 'step' : undefined}
              onClick={() => {
                setStep(item.id)
                setOpen(true)
              }}
            >
              {item.data?.title}
            </button>
          </li>
        ))}
      </ol>
      <div className="tour-toolbar">
        <button
          type="button"
          className="button"
          onClick={() => actionsRef.current?.start('compose')}
        >
          Restart
        </button>
        <p className="muted">
          {open ? 'Open' : 'Closed'}. Step: {step}.
        </p>
      </div>
      <div className="tour-toolbar">
        <button ref={compose} type="button" className="button">
          Compose
        </button>
        <button ref={labels} type="button" className="button">
          Labels
        </button>
        <button ref={archive} type="button" className="button">
          Archive
        </button>
      </div>
      <Tour.Root
        steps={steps}
        open={open}
        onOpenChange={setOpen}
        step={step}
        onStepChange={setStep}
        actionsRef={actionsRef}
        modal={false}
      >
        {({ step: shown }) => (
          <Tour.Portal>
            <Tour.Spotlight className="tour-spotlight" />
            <Tour.Positioner className="tour-positioner">
              <Tour.Popup className="popover tour-popup">
                <Tour.Arrow className="arrow" />
                <div className="tour-head">
                  <Tour.Progress className="tour-progress" />
                  <Tour.Close className="tour-close" aria-label="Close tour">
                    <XIcon />
                  </Tour.Close>
                </div>
                <Tour.Title className="popover-title">{shown?.data?.title}</Tour.Title>
                <Tour.Description className="muted">{shown?.data?.body}</Tour.Description>
                <div className="tour-footer">
                  <Tour.Previous className="button" />
                  <Tour.Next className="button" />
                </div>
              </Tour.Popup>
            </Tour.Positioner>
          </Tour.Portal>
        )}
      </Tour.Root>
    </div>
  )
}
