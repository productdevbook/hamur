import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/search-field/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A SearchField named `q` in a form, its `value` attribute the default. */
function mount({ around = '$' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    '<label for="q">Search</label><hamur-search-field value="cats">' +
      '<hamur-search-field-input><input id="q" name="q"></hamur-search-field-input>' +
      '<hamur-search-field-clear><button></button></hamur-search-field-clear>' +
      '</hamur-search-field>',
  )}</form>`
  document.body.append(container)
  return container
}

const input = (container: ParentNode) => container.querySelector<HTMLInputElement>('#q')!
const clear = (container: ParentNode) => container.querySelector('button')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('SearchField form', () => {
  it('submits its own input under its name, and the Clear empties it without submitting', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    let submits = 0
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      submits += 1
    })
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(submitted(form)).toEqual([['q', 'cats']])
    expect(clear(container).hidden).toBe(false)
    await userEvent.click(clear(container))
    await tick()
    expect(submits).toBe(0)
    expect(submitted(form)).toEqual([['q', '']])
    expect(clear(container).hidden).toBe(true)
    expect(clear(container).getAttribute('type')).toBe('button')
  })

  it('goes back to its default text on reset', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(input(container))
    await userEvent.keyboard('{End}s')
    expect(submitted(form)).toEqual([['q', 'catss']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['q', 'cats']])
    expect(container.querySelector('hamur-search-field')).toHaveAttribute('data-filled')
  })

  it('is disabled and not submitted inside a disabled fieldset', async () => {
    const container = mount({ around: '<fieldset disabled>$</fieldset>' })
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([])
    expect(input(container).matches(':disabled')).toBe(true)
  })

  it('focuses its input from a label pointing at it', async () => {
    const container = mount()
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(input(container))
  })
})
