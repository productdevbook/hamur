import { createEffect, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Tour } from '../src/tour'

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('Tour', () => {
  it('turns open false when closing starts, keeps the step through the exit, then gives null', async () => {
    const seen: Array<{ step: string | null; index: number; open: boolean }> = []
    render(() => (
      <Tour.Root steps={[{ id: 'one' }, { id: 'two' }]}>
        {(tour) => {
          createEffect(
            () => ({ step: tour.step?.id ?? null, index: tour.index, open: tour.open }),
            (value) => {
              seen.push(value)
            },
          )
          return (
            <>
              <Tour.Trigger data-testid="trigger">Start</Tour.Trigger>
              <Tour.Portal>
                <Tour.Positioner>
                  <Tour.Popup data-testid="popup">
                    <Tour.Close data-testid="close" />
                  </Tour.Popup>
                </Tour.Positioner>
              </Tour.Portal>
            </>
          )
        }}
      </Tour.Root>
    ))
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(seen.at(-1)).toEqual({ step: 'one', index: 0, open: true })

    seen.length = 0
    await user.click(byId('close')!)
    await until(() => byId('popup') == null)
    flush()

    expect(seen[0]).toEqual({ step: 'one', index: 0, open: false })
    expect(seen.at(-1)).toEqual({ step: null, index: -1, open: false })
  })
})
