import { afterEach, describe, expect, it, vi } from 'vitest'
import { changesOnReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/editable/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** An Editable named `displayName` in a form, its `value` and `editing` set before it upgrades. */
function mount({ around = '$', editing = false } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<label for="name">Name</label><hamur-editable name="displayName" aria-label="Name"><hamur-editable-preview></hamur-editable-preview><hamur-editable-input><input id="name"></hamur-editable-input></hamur-editable>`,
  )}</form>`
  const root = template.content.querySelector('hamur-editable') as HTMLElement & {
    value: string
    editing: boolean
  }
  root.value = 'Jane'
  if (editing) root.editing = true
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const preview = (container: ParentNode) =>
  container.querySelector<HTMLElement>('hamur-editable-preview')!
const input = (container: ParentNode) => container.querySelector<HTMLInputElement>('#name')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

/** Resets the form with an ancestor that cancels the `reset`, and waits for the task after it. */
async function resetCancelled(form: HTMLFormElement) {
  const cancel = vi.fn((event: Event) => event.preventDefault())
  document.addEventListener('reset', cancel)
  try {
    form.reset()
    await tick()
    await tick()
  } finally {
    document.removeEventListener('reset', cancel)
  }
  expect(cancel).toHaveBeenCalledTimes(1)
}

describe('Editable form association', () => {
  it('has no hidden input and submits the committed value, not the draft', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(submitted(form)).toEqual([['displayName', 'Jane']])
    await userEvent.click(preview(container))
    await tick()
    expect(document.activeElement).toBe(input(container))
    await userEvent.keyboard('Ada')
    expect(submitted(form)).toEqual([['displayName', 'Jane']])
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(submitted(form)).toEqual([['displayName', 'Ada']])
    expect(preview(container).textContent).toBe('Ada')
  })

  it('goes back to its default on reset', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(preview(container))
    await tick()
    await userEvent.keyboard('Ada{Enter}')
    await tick()
    await userEvent.click(preview(container))
    await userEvent.keyboard('Grace')
    await tick()
    expect(input(container).value).toBe('Grace')
    const edits = changesOnReset(form, 'editable', 'editingchange')
    const changes = changesOnReset(form, 'editable')
    form.reset()
    await tick()
    expect(edits).toEqual([false])
    expect(changes).toEqual(['Jane'])
    expect(submitted(form)).toEqual([['displayName', 'Jane']])
    expect(preview(container).textContent).toBe('Jane')
  })

  it('keeps the value and the edit when an ancestor calls preventDefault() on the reset', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(preview(container))
    await tick()
    await userEvent.keyboard('Ada{Enter}')
    await tick()
    await userEvent.click(preview(container))
    await tick()
    await userEvent.keyboard('Grace')
    await resetCancelled(form)
    expect(submitted(form)).toEqual([['displayName', 'Ada']])
    expect(document.activeElement).toBe(input(container))
    expect(input(container).value).toBe('Grace')
  })

  it('is disabled and not submitted inside a disabled fieldset', async () => {
    const container = mount({ around: '<fieldset disabled>$</fieldset>' })
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([])
    expect(preview(container)).toHaveAttribute('aria-disabled', 'true')
    preview(container).click()
    await tick()
    expect(input(container).hidden).toBe(true)
  })

  it('focuses its Input from a label pointing at it while editing', async () => {
    const container = mount({ editing: true })
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(input(container))
  })
})
