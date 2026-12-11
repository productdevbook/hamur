import { Tour, type TourStep } from '@hamur/ui-solid/tour'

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

export default function TourCenteredExample() {
  let upload: HTMLButtonElement | undefined
  let filter: HTMLInputElement | undefined
  const steps: TourStep<Copy>[] = [
    {
      id: 'welcome',
      target: null,
      data: { title: 'Welcome to Files', body: 'Three steps show you where things are.' },
    },
    {
      id: 'upload',
      target: () => upload ?? null,
      data: { title: 'Upload files', body: 'Add files from your computer.' },
    },
    {
      id: 'filter',
      target: () => filter ?? null,
      data: { title: 'Filter the list', body: 'Type part of a name to narrow the list.' },
    },
  ]
  return (
    <div class="tour-page">
      <div class="tour-toolbar">
        <button ref={(el) => (upload = el)} type="button" class="button">
          Upload
        </button>
        <input
          ref={(el) => (filter = el)}
          class="input tour-search"
          aria-label="Filter files"
          placeholder="Filter files"
        />
      </div>
      <Tour.Root steps={steps}>
        {(tour) => (
          <>
            <Tour.Trigger class="button">Start the tour</Tour.Trigger>
            <Tour.Portal>
              <Tour.Backdrop class="backdrop" />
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
          </>
        )}
      </Tour.Root>
    </div>
  )
}
