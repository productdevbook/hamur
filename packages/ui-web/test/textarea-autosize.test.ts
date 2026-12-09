import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/textarea-autosize/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A TextareaAutosize named `notes` in a form, its `<textarea>` the author's with a default text. */
function mount({ around = '$' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    '<label for="notes">Notes</label><hamur-textarea-autosize max-rows="4">' +
      '<textarea id="notes" name="notes">One</textarea></hamur-textarea-autosize>',
  )}</form>`
  document.body.append(container)
  return container
}

const textarea = (container: ParentNode) => container.querySelector<HTMLTextAreaElement>('#notes')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('TextareaAutosize form', () => {
  it('submits its own textarea and grows with its text up to max-rows', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    expect(submitted(form)).toEqual([['notes', 'One']])
    const before = textarea(container).getBoundingClientRect().height
    await userEvent.click(textarea(container))
    await userEvent.keyboard('{Control>}{End}{/Control}{Enter}Two{Enter}Three')
    await tick()
    expect(submitted(form)).toEqual([['notes', 'One\nTwo\nThree']])
    expect(textarea(container).getBoundingClientRect().height).toBeGreaterThan(before)
  })

  it('goes back to its default text and its height on reset', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    const before = textarea(container).getBoundingClientRect().height
    await userEvent.click(textarea(container))
    await userEvent.keyboard('{Control>}{End}{/Control}{Enter}Two{Enter}Three')
    await tick()
    form.reset()
    await tick()
    await tick()
    expect(submitted(form)).toEqual([['notes', 'One']])
    expect(textarea(container).getBoundingClientRect().height).toBe(before)
  })

  it('is disabled and not submitted inside a disabled fieldset', async () => {
    const container = mount({ around: '<fieldset disabled>$</fieldset>' })
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([])
    expect(textarea(container).matches(':disabled')).toBe(true)
  })

  it('focuses its textarea from a label pointing at it', async () => {
    const container = mount()
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(textarea(container))
  })
})
