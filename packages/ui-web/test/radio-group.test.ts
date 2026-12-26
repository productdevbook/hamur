import { afterEach, expect, it } from 'vitest'
import '../src/radio-group'
import '../src/radio'
import '../src/checkbox-group'
import '../src/checkbox'

afterEach(() => {
  document.body.innerHTML = ''
})

it.each(['radio', 'checkbox'])('restores the %s group selection on reset', async (kind) => {
  const group = 'hamur-' + kind + '-group'
  const item = 'hamur-' + kind
  document.body.innerHTML = `<form><${group} ${kind === 'radio' ? 'name="size" value="m"' : ''}>
    <${item} value="m"></${item}><${item} value="l"></${item}>
    </${group}></form>`
  const tick = () => new Promise((resolve) => setTimeout(resolve))
  await tick()
  const items = document.querySelectorAll<HTMLElement>(item)
  items[1].click()
  await tick()
  expect(items[1].getAttribute('aria-checked')).toBe('true')
  document.querySelector('form')!.reset()
  await tick()
  expect(items[1].getAttribute('aria-checked')).toBe('false')
  expect(items[0].getAttribute('aria-checked')).toBe(String(kind === 'radio'))
})
