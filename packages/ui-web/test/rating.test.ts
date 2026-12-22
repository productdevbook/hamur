import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/rating/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A five-star Rating named `score` in a form, its value set before it upgrades. */
function mount(value: number | null | undefined, { around = '$', attribute = false } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-rating name="score" aria-label="Score">${[1, 2, 3, 4, 5]
      .map((star) => `<hamur-rating-item value="${star}"></hamur-rating-item>`)
      .join('')}</hamur-rating>`,
  )}</form>`
  const rating = template.content.querySelector('hamur-rating') as HTMLElement & { value: unknown }
  if (attribute) rating.setAttribute('value', String(value))
  else if (value !== undefined) rating.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const stars = (container: ParentNode) => [
  ...container.querySelectorAll<HTMLElement>('hamur-rating-item'),
]
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('Rating form association', () => {
  it('has no hidden input and submits the rating under the name', async () => {
    const container = mount(3)
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelector('input')).toBe(null)
    expect(submitted(form)).toEqual([['score', '3']])
    stars(container)[4].click()
    await tick()
    expect(submitted(form)).toEqual([['score', '5']])
  })

  it.each([
    { name: 'property', attribute: false },
    { name: 'attribute', attribute: true },
  ])('reports the default from the $name once on reset', async ({ attribute }) => {
    const container = mount(2, { attribute })
    await tick()
    const form = container.querySelector('form')!
    stars(container)[3].click()
    await tick()
    expect(submitted(form)).toEqual([['score', '4']])
    const changes = changesOnReset(form, 'rating')
    form.reset()
    await tick()
    expect(changes).toEqual([2])
    expect(submitted(form)).toEqual([['score', '2']])
    expect(stars(container)[1].getAttribute('aria-checked')).toBe('true')
  })

  it('resets a property written immediately before the reset', async () => {
    const container = mount(2)
    await tick()
    const form = container.querySelector('form')!
    const rating = form.querySelector('hamur-rating') as HTMLElement & { value: number }
    const changes = changesOnReset(form, 'rating')
    rating.value = 4
    expect(rating.value).toBe(4)
    form.reset()
    expect(rating.value).toBe(2)
    await tick()
    expect(changes).toEqual([2])
    expect(submitted(form)).toEqual([['score', '2']])
  })

  it('submits the default immediately and keeps a value set right after reset', async () => {
    const container = mount(2)
    await tick()
    const form = container.querySelector('form')!
    const rating = form.querySelector('hamur-rating') as HTMLElement & { value: number }
    stars(container)[3].click()
    await tick()
    expect(submitted(form)).toEqual([['score', '4']])
    form.reset()
    expect(submitted(form)).toEqual([['score', '2']])
    rating.value = 5
    await tick()
    expect(submitted(form)).toEqual([['score', '5']])
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount(3, { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(container.querySelector('hamur-rating')).toHaveAttribute('data-disabled')
    fieldset.disabled = false
    await tick()
    expect(container.querySelector('hamur-rating')).not.toHaveAttribute('data-disabled')
    expect(submitted(form)).toEqual([['score', '3']])
  })

  it('moves and checks with the arrow keys', async () => {
    const container = mount(3)
    await tick()
    const form = container.querySelector('form')!
    stars(container)[2].focus()
    await userEvent.keyboard('{ArrowRight}')
    await tick()
    expect(document.activeElement).toBe(stars(container)[3])
    expect(submitted(form)).toEqual([['score', '4']])
  })
})

describe('Rating value attribute', () => {
  it('checks the star its value attribute names', async () => {
    const container = document.createElement('div')
    container.innerHTML = `<hamur-rating value="3" aria-label="Score">${[1, 2, 3, 4, 5]
      .map((star) => `<hamur-rating-item value="${star}"></hamur-rating-item>`)
      .join('')}</hamur-rating>`
    document.body.append(container)
    await tick()
    const checked = stars(container).filter((star) => star.getAttribute('aria-checked') === 'true')
    expect(checked.map((star) => star.getAttribute('value'))).toEqual(['3'])
  })
})
