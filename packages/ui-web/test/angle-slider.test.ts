import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/angle-slider/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** An AngleSlider named `angle` in a form, its value set before it upgrades. */
function mount(value: number | undefined, { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    '<hamur-angle-slider name="angle" aria-label="Angle"><hamur-angle-slider-control><hamur-angle-slider-thumb></hamur-angle-slider-thumb></hamur-angle-slider-control></hamur-angle-slider>',
  )}</form>`
  const slider = template.content.querySelector('hamur-angle-slider') as HTMLElement & {
    value: unknown
  }
  if (value !== undefined) slider.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const input = (container: ParentNode) =>
  container.querySelector<HTMLInputElement>('input[type=range]')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('AngleSlider form', () => {
  it("submits the thumb's own input under the name", async () => {
    const container = mount(90)
    await tick()
    const form = container.querySelector('form')!
    expect(input(container).parentElement?.localName).toBe('hamur-angle-slider-thumb')
    expect(submitted(form)).toEqual([['angle', '90']])
    input(container).focus()
    await userEvent.keyboard('{ArrowRight}')
    await tick()
    expect(submitted(form)).toEqual([['angle', '91']])
  })

  it('goes back to its first value on reset', async () => {
    const container = mount(45)
    await tick()
    const form = container.querySelector('form')!
    input(container).focus()
    await userEvent.keyboard('{End}')
    await tick()
    expect(submitted(form)).not.toEqual([['angle', '45']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['angle', '45']])
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount(30, { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(container.querySelector('hamur-angle-slider')).toHaveAttribute('data-disabled')
    fieldset.disabled = false
    await tick()
    expect(container.querySelector('hamur-angle-slider')).not.toHaveAttribute('data-disabled')
    expect(submitted(form)).toEqual([['angle', '30']])
  })
})

it('resets to the angle declared in markup', async () => {
  document.body.innerHTML = `<form><hamur-angle-slider name="angle" value="120" aria-label="Angle">
    <hamur-angle-slider-control><hamur-angle-slider-thumb></hamur-angle-slider-thumb></hamur-angle-slider-control>
  </hamur-angle-slider></form>`
  const form = document.querySelector('form')!
  await tick()
  expect(submitted(form)).toEqual([['angle', '120']])
  input(form).focus()
  await userEvent.keyboard('{ArrowRight}')
  await tick()
  expect(submitted(form)).toEqual([['angle', '121']])
  form.reset()
  await tick()
  expect(submitted(form)).toEqual([['angle', '120']])
})
