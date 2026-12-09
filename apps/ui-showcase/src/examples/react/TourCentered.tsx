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

export default function TourCenteredExample() {
  const upload = React.useRef<HTMLButtonElement>(null)
  const filter = React.useRef<HTMLInputElement>(null)
  const steps = React.useMemo<TourStep<Copy>[]>(
    () => [
      {
        id: 'welcome',
        target: null,
        data: { title: 'Welcome to Files', body: 'Three steps show you where things are.' },
      },
      {
        id: 'upload',
        target: upload,
        data: { title: 'Upload files', body: 'Add files from your computer.' },
      },
      {
        id: 'filter',
        target: filter,
        data: { title: 'Filter the list', body: 'Type part of a name to narrow the list.' },
      },
    ],
    [],
  )
  return (
    <div className="tour-page">
      <div className="tour-toolbar">
        <button ref={upload} type="button" className="button">
          Upload
        </button>
        <input
          ref={filter}
          className="input tour-search"
          aria-label="Filter files"
          placeholder="Filter files"
        />
      </div>
      <Tour.Root steps={steps}>
        {({ step }) => (
          <>
            <Tour.Trigger className="button">Start the tour</Tour.Trigger>
            <Tour.Portal>
              <Tour.Backdrop className="backdrop" />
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
                  <Tour.Title className="popover-title">{step?.data?.title}</Tour.Title>
                  <Tour.Description className="muted">{step?.data?.body}</Tour.Description>
                  <div className="tour-footer">
                    <Tour.Previous className="button" />
                    <Tour.Next className="button" />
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
