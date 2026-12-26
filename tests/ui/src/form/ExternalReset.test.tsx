import { expect, it, onTestFinished, vi } from 'vitest'
import { FormReset } from '../../../../packages/ui-dom/src/form-reset'

it('drops a pending reset when a control changes its external form', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const first = host.appendChild(document.createElement('form'))
  const second = host.appendChild(document.createElement('form'))
  first.id = 'first'
  second.id = 'second'
  const input = host.appendChild(document.createElement('input'))
  const reset = vi.fn()
  const binding = new FormReset(reset)
  onTestFinished(() => {
    binding.dispose()
    host.remove()
  })
  input.setAttribute('form', first.id)
  binding.sync(input)
  first.reset()
  input.setAttribute('form', second.id)
  binding.sync(input)
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(reset).not.toHaveBeenCalled()
  second.reset()
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(reset).toHaveBeenCalledOnce()
})
