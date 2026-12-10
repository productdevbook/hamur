import * as React from 'react'
import { Tour, type TourStep } from '@hamur/ui-react/tour'

interface Copy {
  title: string
  body: string
}

const BARS = [40, 65, 50, 80, 95, 70]

function XIcon() {
  return (
    <svg className="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TourLateTargetExample() {
  const [report, setReport] = React.useState<'none' | 'loading' | 'loaded'>('none')
  const load = React.useRef<HTMLButtonElement>(null)
  const chart = React.useRef<HTMLDivElement>(null)
  const steps = React.useMemo<TourStep<Copy>[]>(
    () => [
      {
        id: 'load',
        target: load,
        data: {
          title: 'Load a report',
          body: 'Next loads the report; the tour waits for its chart.',
        },
      },
      {
        id: 'chart',
        target: chart,
        data: { title: 'Revenue by month', body: 'Each bar is one month of the last half year.' },
      },
    ],
    [],
  )

  React.useEffect(() => {
    if (report !== 'loading') return undefined
    const timeout = setTimeout(() => setReport('loaded'), 1500)
    return () => clearTimeout(timeout)
  }, [report])

  return (
    <div className="tour-page">
      <div className="tour-toolbar">
        <button
          ref={load}
          type="button"
          className="button"
          onClick={() => setReport((current) => (current === 'none' ? 'loading' : current))}
        >
          Load report
        </button>
      </div>
      {report === 'loaded' ? (
        <div ref={chart} className="tour-chart" role="img" aria-label="Revenue by month">
          {BARS.map((height, index) => (
            <span key={index} className="tour-bar" style={{ height: `${height}%` }} />
          ))}
        </div>
      ) : (
        <p className="muted">{report === 'loading' ? 'Loading the chart…' : 'No report loaded.'}</p>
      )}
      <Tour.Root
        steps={steps}
        onOpenChange={(open) => {
          if (open) setReport('none')
        }}
        onStepChange={(id) => {
          if (id === 'chart') setReport((current) => (current === 'none' ? 'loading' : current))
        }}
      >
        {({ step }) => (
          <>
            <Tour.Trigger className="button">Show me around</Tour.Trigger>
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
