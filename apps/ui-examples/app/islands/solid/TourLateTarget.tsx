import { createSignal, For, onCleanup, Show } from 'solid-js'
import { Tour, type TourStep } from '@hamur/ui-solid/tour'

interface Copy {
  title: string
  body: string
}

const BARS = [40, 65, 50, 80, 95, 70]

function XIcon() {
  return (
    <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TourLateTargetExample() {
  const [report, setReport] = createSignal<'none' | 'loading' | 'loaded'>('none')
  let timeout: ReturnType<typeof setTimeout> | undefined
  let load: HTMLButtonElement | undefined
  let chart: HTMLDivElement | undefined
  const startLoading = () => {
    if (report() !== 'none') return
    setReport('loading')
    timeout = setTimeout(() => setReport('loaded'), 1500)
  }
  onCleanup(() => clearTimeout(timeout))
  const steps: TourStep<Copy>[] = [
    {
      id: 'load',
      target: () => load ?? null,
      data: {
        title: 'Load a report',
        body: 'Next loads the report; the tour waits for its chart.',
      },
    },
    {
      id: 'chart',
      target: () => chart ?? null,
      data: { title: 'Revenue by month', body: 'Each bar is one month of the last half year.' },
    },
  ]
  return (
    <div class="tour-page">
      <div class="tour-toolbar">
        <button ref={(el) => (load = el)} type="button" class="button" onClick={startLoading}>
          Load report
        </button>
      </div>
      <Show
        when={report() === 'loaded'}
        fallback={
          <p class="muted">{report() === 'loading' ? 'Loading the chart…' : 'No report loaded.'}</p>
        }
      >
        <div ref={(el) => (chart = el)} class="tour-chart" role="img" aria-label="Revenue by month">
          <For each={BARS}>
            {(height) => <span class="tour-bar" style={{ height: `${height}%` }} />}
          </For>
        </div>
      </Show>
      <Tour.Root
        steps={steps}
        onOpenChange={(open) => {
          if (!open) return
          clearTimeout(timeout)
          chart = undefined
          setReport('none')
        }}
        onStepChange={(id) => {
          if (id === 'chart') startLoading()
        }}
      >
        {(tour) => (
          <>
            <Tour.Trigger class="button">Show me around</Tour.Trigger>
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
