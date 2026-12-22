import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/tags-input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-tags-input name="tags" aria-label="Tags">
      <hamur-tags-input-list></hamur-tags-input-list>
      <hamur-tags-input-input><input /></hamur-tags-input-input>
    </hamur-tags-input>`,
  )}</form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    root: container.querySelector('hamur-tags-input') as HTMLElement & { value: string[] },
    input: container.querySelector('input')!,
    fieldset: container.querySelector('fieldset'),
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('TagsInput form association', () => {
  it('has no hidden input and submits one entry per tag under the name', async () => {
    const { form, root, input } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(1)
    expect(submitted(form)).toEqual([])
    input.focus()
    await userEvent.keyboard('red{Enter}blue{Enter}')
    await tick()
    expect(root.value).toEqual(['red', 'blue'])
    expect(submitted(form)).toEqual([
      ['tags', 'red'],
      ['tags', 'blue'],
    ])
  })

  it('goes back to no tags on reset', async () => {
    const { form, input } = mount()
    await tick()
    input.focus()
    await userEvent.keyboard('red{Enter}')
    await tick()
    expect(submitted(form)).toEqual([['tags', 'red']])
    const changes = changesOnReset(form, 'tags-input')
    form.reset()
    await tick()
    expect(changes).toEqual([[]])
    expect(submitted(form)).toEqual([])
  })

  it('submits nothing inside a disabled fieldset', async () => {
    const { form, root, fieldset } = mount({ around: '<fieldset>$</fieldset>' })
    root.value = ['red']
    await tick()
    expect(submitted(form)).toEqual([['tags', 'red']])
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
