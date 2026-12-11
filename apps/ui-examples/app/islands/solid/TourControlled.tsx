import { createSignal, For } from 'solid-js'
import { Tour, type TourRootActions, type TourStep } from '@hamur/ui-solid/tour'

interface Copy {
  title: string
  body: string
}

function XIcon() {
  return (
    <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TourControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [step, setStep] = createSignal('compose')
  const actionsRef: { current: TourRootActions | null } = { current: null }
  let compose: HTMLButtonElement | undefined
  let labels: HTMLButtonElement | undefined
  let archive: HTMLButtonElement | undefined
  const steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: () => compose ?? null,
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'labels',
      target: () => labels ?? null,
      data: { title: 'Labels', body: 'Sort messages under labels of your own.' },
    },
    {
      id: 'archive',
      target: () => archive ?? null,
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  return (
    <div class="tour-page">
      <ol class="tour-steps" aria-label="Tour steps">
        <For each={steps}>
          {(item) => (
            <li>
              <button
                type="button"
                class="tour-step"
                aria-current={item.id === step() ? 'step' : undefined}
                onClick={() => {
                  setStep(item.id)
                  setOpen(true)
                }}
              >
                {item.data?.title}
              </button>
            </li>
          )}
        </For>
      </ol>
      <div class="tour-toolbar">
        <button type="button" class="button" onClick={() => actionsRef.current?.start('compose')}>
          Restart
        </button>
        <p class="muted">
          {open() ? 'Open' : 'Closed'}. Step: {step()}.
        </p>
      </div>
      <div class="tour-toolbar">
        <button ref={(el) => (compose = el)} type="button" class="button">
          Compose
        </button>
        <button ref={(el) => (labels = el)} type="button" class="button">
          Labels
        </button>
        <button ref={(el) => (archive = el)} type="button" class="button">
          Archive
        </button>
      </div>
      <Tour.Root
        steps={steps}
        open={open()}
        onOpenChange={(next) => setOpen(next)}
        step={step()}
        onStepChange={(id) => setStep(id)}
        actionsRef={actionsRef}
        modal={false}
      >
        {(tour) => (
          <Tour.Portal>
            <Tour.Spotlight class="tour-spotlight" />
            <Tour.Positioner class="tour-positioner">
              <Tour.Popup class="popover tour-popup">
                <Tour.Arrow class="arrow" />
                <div class="tour-head">
                  <Tour.Progress class="tour-progress" />
                  <Tour.Close class="tour-close" aria-label="Close tour">
                    <XIcon />
                  </Tour.Close>
                </div>
                <Tour.Title class="popover-title">{tour.step?.data?.title}</Tour.Title>
                <Tour.Description class="muted">{tour.step?.data?.body}</Tour.Description>
                <div class="tour-footer">
                  <Tour.Previous class="button" />
                  <Tour.Next class="button" />
                </div>
              </Tour.Popup>
            </Tour.Positioner>
          </Tour.Portal>
        )}
      </Tour.Root>
    </div>
  )
}
