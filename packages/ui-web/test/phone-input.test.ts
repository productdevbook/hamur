import { afterEach, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/phone-input/index'
import { changesOnReset, clickReset } from './reset-events'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

it('emits valuechange when the reset button restores the default phone number', async () => {
  const form = document.createElement('form')
  form.innerHTML = `<hamur-phone-input name="phone" aria-label="Phone" value="+14155550123">
    <hamur-phone-input-control><input /></hamur-phone-input-control>
  </hamur-phone-input>`
  document.body.append(form)
  await tick()
  const input = form.querySelector('input')!
  await userEvent.click(input)
  await userEvent.keyboard('{End}{Backspace}4')
  await tick()
  expect(new FormData(form).get('phone')).toBe('+14155550124')
  const changes = changesOnReset(form, 'phone-input')
  await clickReset(form)
  await tick()
  await tick()
  expect(changes).toEqual(['+14155550123'])
  expect(new FormData(form).get('phone')).toBe('+14155550123')
})
