import { afterEach, expect, it } from 'vitest'
import { Toaster, createToastManager } from '../../react/toast.tsx'
import { slot } from '../react/parts.tsx'
import { cleanup, interact, render } from '../react/render.tsx'

afterEach(cleanup)

it('wraps file names before they cover the toast actions', async () => {
  const manager = createToastManager()
  await render(<Toaster toastManager={manager} />)
  await interact(() => {
    manager.add({
      title: 'Deleted',
      description: 'a'.repeat(80) + '.txt',
      actionProps: { children: 'Undo' },
    })
  })
  const description = slot('toast-description')!
  expect(description.scrollWidth).toBeLessThanOrEqual(description.clientWidth)
})
