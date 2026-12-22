import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/direction-provider/index'
import '../src/field/index'
import '../src/slider/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const thumbs = (count: number) =>
  Array.from({ length: count }, () => '<hamur-slider-thumb></hamur-slider-thumb>').join('')

function mount(html: string, value?: number | number[], into: ParentNode = document.body) {
  const template = document.createElement('template')
  template.innerHTML = html
  const slider = template.content.querySelector('hamur-slider')
  if (slider && value !== undefined) slider.value = value
  const container = document.createElement('div')
  container.append(template.content)
  into.append(container)
  return container
}

const inputs = (container: ParentNode) => [
  ...container.querySelectorAll<HTMLInputElement>('input[type=range]'),
]
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('Slider form', () => {
  it("submits each thumb's own input under the name", async () => {
    const container = mount(
      `<form><hamur-slider name="price"><hamur-slider-control>${thumbs(2)}</hamur-slider-control></hamur-slider></form>`,
      [20, 60],
    )
    await tick()
    const form = container.querySelector('form')!
    const [first, second] = inputs(container)
    expect(first.parentElement?.localName).toBe('hamur-slider-thumb')
    expect(second.parentElement?.localName).toBe('hamur-slider-thumb')
    expect(submitted(form)).toEqual([
      ['price', '20'],
      ['price', '60'],
    ])
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    await tick()
    expect(submitted(form)).toEqual([
      ['price', '21'],
      ['price', '60'],
    ])
  })

  it('takes an input the author writes inside the thumb', async () => {
    const container = mount(
      '<hamur-slider><hamur-slider-thumb><input type="range" aria-label="Volume" tabindex="-1" /></hamur-slider-thumb></hamur-slider>',
      30,
    )
    await tick()
    const [input] = inputs(container)
    expect(inputs(container)).toHaveLength(1)
    expect(input.getAttribute('aria-label')).toBe('Volume')
    expect(input.getAttribute('tabindex')).toBe('-1')
    expect(input.getAttribute('aria-valuenow')).toBe('30')
  })

  it('goes back to its default on reset, with no event', async () => {
    const container = mount(
      `<form><hamur-slider name="level">${thumbs(1)}</hamur-slider></form>`,
      25,
    )
    await tick()
    const form = container.querySelector('form')!
    const slider = container.querySelector('hamur-slider')!
    const [input] = inputs(container)
    let changes = 0
    slider.addEventListener('valuechange', () => {
      changes += 1
    })
    input.focus()
    await userEvent.keyboard('{End}')
    await tick()
    expect(slider.value).toBe(100)
    expect(changes).toBe(1)
    form.reset()
    await tick()
    expect(slider.value).toBe(25)
    expect(input.value).toBe('25')
    expect(input.getAttribute('aria-valuenow')).toBe('25')
    expect(submitted(form)).toEqual([['level', '25']])
    expect(changes).toBe(1)
  })

  it('is disabled by a disabled fieldset and enabled again', async () => {
    const container = mount(
      `<form><fieldset><hamur-slider name="level">${thumbs(1)}</hamur-slider></fieldset></form>`,
      40,
    )
    await tick()
    const fieldset = container.querySelector('fieldset')!
    const slider = container.querySelector('hamur-slider')!
    const [input] = inputs(container)
    fieldset.disabled = true
    await tick()
    expect(slider.hasAttribute('data-disabled')).toBe(true)
    expect(slider.hasAttribute('disabled')).toBe(false)
    expect(input.disabled).toBe(true)
    fieldset.disabled = false
    await tick()
    expect(slider.hasAttribute('data-disabled')).toBe(false)
    expect(input.disabled).toBe(false)
  })

  it('reflects `disabled` as a boolean attribute', async () => {
    const container = mount(`<hamur-slider>${thumbs(1)}</hamur-slider>`, 40)
    await tick()
    const slider = container.querySelector('hamur-slider')!
    slider.disabled = true
    await tick()
    expect(slider.getAttribute('disabled')).toBe('')
    expect(inputs(container)[0].disabled).toBe(true)
    slider.disabled = false
    await tick()
    expect(slider.hasAttribute('disabled')).toBe(false)
    expect(inputs(container)[0].disabled).toBe(false)
  })

  it('has its form owner and no form value of its own', async () => {
    const container = mount(`<form><hamur-slider>${thumbs(1)}</hamur-slider></form>`, 40)
    await tick()
    const slider = container.querySelector('hamur-slider')!
    // The property is the form owner, as on a native control; the `form` attribute is the option.
    expect(Reflect.get(slider, 'form')).toBe(container.querySelector('form'))
    expect(submitted(container.querySelector('form')!)).toEqual([])
  })
})

describe('Slider thumbs and direction', () => {
  it('keys thumbs without an index by their place', async () => {
    const root = document.createElement('hamur-slider')
    root.value = [20, 40]
    root.append(
      document.createElement('hamur-slider-thumb'),
      document.createElement('hamur-slider-thumb'),
    )
    document.body.append(root)
    await tick()
    const [first, second] = [...root.querySelectorAll('hamur-slider-thumb')]
    expect(first.getAttribute('data-index')).toBe('0')
    expect(second.getAttribute('data-index')).toBe('1')
    expect(first.id).not.toBe(second.id)
    expect(inputs(root).map((input) => input.getAttribute('aria-valuenow'))).toEqual(['20', '40'])
  })

  it('reads the direction of the closest provider and follows it', async () => {
    const container = mount(
      `<hamur-direction-provider direction="rtl"><hamur-slider>${thumbs(1)}</hamur-slider></hamur-direction-provider>`,
      50,
    )
    await tick()
    const [input] = inputs(container)
    input.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await tick()
    expect(input.getAttribute('aria-valuenow')).toBe('51')
    container.querySelector('hamur-direction-provider')!.setAttribute('direction', 'ltr')
    await tick()
    await userEvent.keyboard('{ArrowLeft}')
    await tick()
    expect(input.getAttribute('aria-valuenow')).toBe('50')
  })

  it('focuses the thumb in its shadow root when the outer document has a matching id', async () => {
    const host = document.createElement('div')
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const unrelated = document.createElement('input')
    unrelated.setAttribute('aria-label', 'Unrelated control')
    document.body.append(unrelated, host)
    const container = mount(
      `<hamur-field><hamur-slider><hamur-slider-label>Volume</hamur-slider-label><hamur-slider-control>${thumbs(1)}</hamur-slider-control></hamur-slider></hamur-field>`,
      50,
      shadowRoot,
    )
    await tick()
    const [input] = inputs(container)
    expect(input.id).not.toBe('')
    unrelated.id = input.id
    await userEvent.click(container.querySelector('hamur-slider-label')!)
    expect(shadowRoot.activeElement).toBe(input)
    expect(document.activeElement).not.toBe(unrelated)
  })
})

describe('Slider CSS variables', () => {
  it('carries the range beside an author style and follows the value property', async () => {
    const container = mount('<hamur-slider style="color: red"></hamur-slider>', [20, 60])
    await tick()
    const slider = container.querySelector('hamur-slider')!
    const range = () => [
      slider.style.getPropertyValue('--slider-range-start'),
      slider.style.getPropertyValue('--slider-range-end'),
      slider.style.color,
    ]
    expect(range()).toEqual(['20%', '60%', 'red'])
    slider.value = [30, 90]
    await tick()
    expect(range()).toEqual(['30%', '90%', 'red'])
  })
})
