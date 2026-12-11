import { afterEach, expect, it } from 'vitest'
import '../src/color-swatch/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 50))

afterEach(() => {
  document.body.innerHTML = ''
})

it('shows the color its color attribute names', async () => {
  document.body.innerHTML = '<hamur-color-swatch color="#6699cc"></hamur-color-swatch>'
  await tick()
  const swatch = document.querySelector('hamur-color-swatch')!
  expect(swatch.getAttribute('aria-label')).toBe('blue')
  expect(swatch.hasAttribute('data-empty')).toBe(false)
})

it('has no color without one', async () => {
  document.body.innerHTML = '<hamur-color-swatch></hamur-color-swatch>'
  await tick()
  expect(document.querySelector('hamur-color-swatch')!.hasAttribute('data-empty')).toBe(true)
})
