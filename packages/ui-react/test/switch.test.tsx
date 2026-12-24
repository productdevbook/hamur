import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { defineSwitchSuite } from '@hamur/ui-behavior-tests'
import { Switch } from '../src/switch'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

defineSwitchSuite({
  async switch(props = {}, wrapInLabel = false) {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    let current = props
    const draw = () => {
      const element = (
        <Switch.Root {...current}>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      )
      root.render(wrapInLabel ? <label>{element}</label> : element)
    }
    await act(async () => draw())
    return {
      container,
      flush: () => act(async () => {}),
      async update(next) {
        current = { ...current, ...next }
        await act(async () => draw())
      },
      unmount() {
        act(() => root.unmount())
        container.remove()
      },
    }
  },
})

describe('Switch in <Activity>', () => {
  it('aborts the action asked for after it was shown again when it is removed', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const signals: AbortSignal[] = []
    const show = (mode: 'visible' | 'hidden') =>
      act(async () =>
        root.render(
          <React.Activity mode={mode}>
            <Switch.Root
              checkedChangeAction={(_, details) => {
                signals.push(details.signal)
                return new Promise(() => {})
              }}
            />
          </React.Activity>,
        ),
      )
    const press = () =>
      act(async () => (container.querySelector('[role="switch"]') as HTMLElement).click())
    const aborted = () => signals.map((signal) => signal.aborted)

    await show('visible')
    await press()
    expect(aborted()).toEqual([false])
    await show('hidden')
    expect(aborted()).toEqual([true])
    await show('visible')
    await press()
    expect(aborted()).toEqual([true, false])
    await act(async () => root.unmount())
    expect(aborted()).toEqual([true, true])
    container.remove()
  })
})
