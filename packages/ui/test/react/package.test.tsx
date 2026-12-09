import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@hamur/ui-react/button'
import { afterEach, expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'

// The ui-react project renders the React package, as the styled React parts will (BN-309).
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  document.body.replaceChildren()
})

it('renders a @hamur/ui-react part with cn classes and data-slot', async () => {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <Button data-slot="button" className={cn('px-2', 'px-4')} disabled>
        Save
      </Button>,
    )
  })
  const button = container.querySelector('button')!
  expect(button.className).toBe('px-4')
  expect(button.getAttribute('data-slot')).toBe('button')
  expect(button.hasAttribute('data-disabled')).toBe(true)
  await act(async () => root.unmount())
})
