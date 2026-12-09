import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/mention-input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  const container = document.createElement('div')
  container.innerHTML = `<form>
    <hamur-mention-input name="comment" aria-label="Comment">
      <hamur-mention-input-input><textarea></textarea></hamur-mention-input-input>
    </hamur-mention-input>
  </form>`
  const root = container.querySelector<HTMLElement & { defaultValue: string }>(
    'hamur-mention-input',
  )!
  root.defaultValue = 'Hi'
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    root,
    field: container.querySelector('textarea')!,
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('MentionInput form association', () => {
  it('has no hidden input and submits the text under the name', async () => {
    const { form, field } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([['comment', 'Hi']])
    field.focus()
    field.setSelectionRange(2, 2)
    await userEvent.keyboard(' there')
    await tick()
    expect(submitted(form)).toEqual([['comment', 'Hi there']])
  })

  it('goes back to its defaultValue on reset', async () => {
    const { form, field } = mount()
    await tick()
    field.focus()
    field.setSelectionRange(2, 2)
    await userEvent.keyboard('!')
    await tick()
    expect(submitted(form)).toEqual([['comment', 'Hi!']])
    form.reset()
    await tick()
    expect(field.value).toBe('Hi')
    expect(submitted(form)).toEqual([['comment', 'Hi']])
  })
})
