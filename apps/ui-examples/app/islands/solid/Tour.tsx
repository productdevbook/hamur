import { Tour, type TourStep } from '@hamur/ui-solid/tour'
import { play } from './_play'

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

export default function TourExample() {
  let newFile: HTMLButtonElement | undefined
  let search: HTMLInputElement | undefined
  let settings: HTMLElement | undefined
  const steps: TourStep<Copy>[] = [
    {
      id: 'new-file',
      target: () => newFile ?? null,
      data: { title: 'Create a file', body: 'Start a blank document from the toolbar.' },
    },
    {
      id: 'search',
      target: () => search ?? null,
      data: { title: 'Find anything', body: 'Search file names and their contents.' },
    },
    {
      id: 'settings',
      target: () => settings ?? null,
      side: 'top',
      data: { title: 'Your settings', body: 'Turn autosave and sharing on or off here.' },
    },
  ]
  return (
    <div class="tour-page">
      <div class="tour-toolbar">
        <button ref={(el) => (newFile = el)} type="button" class="button">
          New file
        </button>
        <input
          ref={(el) => (search = el)}
          class="input tour-search"
          aria-label="Search files"
          placeholder="Search files"
        />
      </div>
      <section ref={(el) => (settings = el)} class="tour-settings" aria-label="Settings">
        <label class="row">
          <input type="checkbox" checked />
          Autosave
        </label>
        <label class="row">
          <input type="checkbox" />
          Share with my team
        </label>
      </section>
      <Tour.Root steps={steps} {...play('Root')}>
        {(tour) => (
          <>
            <Tour.Trigger class="button" {...play('Trigger')}>
              Take the tour
            </Tour.Trigger>
            <Tour.Portal {...play('Portal')}>
              <Tour.Backdrop class="backdrop" {...play('Backdrop')} />
              <Tour.Spotlight class="tour-spotlight" {...play('Spotlight')} />
              <Tour.Positioner class="tour-positioner" {...play('Positioner')}>
                <Tour.Popup class="popover tour-popup" {...play('Popup')}>
                  <Tour.Arrow class="arrow" {...play('Arrow')} />
                  <div class="tour-head">
                    <Tour.Progress class="tour-progress" {...play('Progress')} />
                    <Tour.Close class="tour-close" aria-label="Close tour" {...play('Close')}>
                      <XIcon />
                    </Tour.Close>
                  </div>
                  <Tour.Title class="popover-title" {...play('Title')}>
                    {tour.step?.data?.title}
                  </Tour.Title>
                  <Tour.Description class="muted" {...play('Description')}>
                    {tour.step?.data?.body}
                  </Tour.Description>
                  <div class="tour-footer">
                    <Tour.Skip class="tour-skip" {...play('Skip')} />
                    <Tour.Previous class="button" {...play('Previous')} />
                    <Tour.Next class="button" {...play('Next')} />
                  </div>
                </Tour.Popup>
              </Tour.Positioner>
            </Tour.Portal>
          </>
        )}
      </Tour.Root>
    </div>
  )
}
