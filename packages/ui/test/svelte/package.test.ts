import { expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import PackageFixture from './fixtures/PackageFixture.svelte'
import { mount, unmountAll } from './mount.ts'

// The ui-svelte project renders the Svelte package, as the styled Svelte parts do (BN-314).
it('renders a @hamur/ui-svelte part with cn classes and data-slot', async () => {
  const host = await mount(PackageFixture, { className: cn('px-2', 'px-4') })
  const button = host.querySelector('button')!
  expect(button.className).toBe('px-4')
  expect(button.getAttribute('data-slot')).toBe('button')
  expect(button.hasAttribute('data-disabled')).toBe(true)
  unmountAll()
})
