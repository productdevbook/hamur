import { createApp, h, nextTick } from 'vue'
import { Button } from '@hamur/ui-vue/button'
import { afterEach, expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'

// The ui-vue project renders the Vue package, as the styled Vue parts will (BN-310).
afterEach(() => {
  document.body.replaceChildren()
})

it('renders a @hamur/ui-vue part with cn classes and data-slot', async () => {
  const container = document.body.appendChild(document.createElement('div'))
  const app = createApp(() =>
    h(Button, { 'data-slot': 'button', class: cn('px-2', 'px-4'), disabled: true }, () => 'Save'),
  )
  app.mount(container)
  await nextTick()
  const button = container.querySelector('button')!
  expect(button.className).toBe('px-4')
  expect(button.getAttribute('data-slot')).toBe('button')
  expect(button.hasAttribute('data-disabled')).toBe(true)
  app.unmount()
})
