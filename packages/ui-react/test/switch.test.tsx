import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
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
