import { flush } from 'solid-js'
import { render } from '@solidjs/web'
import { Button } from '@hamur/ui-solid/button'
import { afterEach, expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'

// The ui-solid project renders the Solid package, as the styled Solid parts do (BN-316).
afterEach(() => {
  document.body.replaceChildren()
})

it('renders a @hamur/ui-solid part with cn classes and data-slot', () => {
  const container = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () => (
      <Button data-slot="button" class={cn('px-2', 'px-4')} disabled>
        Save
      </Button>
    ),
    container,
  )
  flush()
  const button = container.querySelector('button')!
  expect(button.className).toBe('px-4')
  expect(button.getAttribute('data-slot')).toBe('button')
  expect(button.hasAttribute('data-disabled')).toBe(true)
  dispose()
})
