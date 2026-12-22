import { afterEach, describe, expect, it, vi } from 'vitest'
import { changesOnReset } from './reset-events'
import '../src/file-upload/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  const container = document.createElement('div')
  container.innerHTML = `<form>
    <hamur-file-upload name="files" multiple aria-label="Files">
      <hamur-file-upload-dropzone>Drop files here</hamur-file-upload-dropzone>
      <hamur-file-upload-list>
        <template>
          <hamur-file-upload-item>
            <hamur-file-upload-item-name></hamur-file-upload-item-name>
            <hamur-file-upload-item-remove><button type="button">Remove</button></hamur-file-upload-item-remove>
          </hamur-file-upload-item>
        </template>
      </hamur-file-upload-list>
    </hamur-file-upload>
  </form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    list: container.querySelector('hamur-file-upload-list') as HTMLElement,
  }
}

const submitted = (form: HTMLFormElement) =>
  [...new FormData(form).entries()].map(([name, file]) => [name, (file as File).name])
const names = (list: HTMLElement) =>
  [...list.querySelectorAll('hamur-file-upload-item-name')].map((name) => name.textContent)

async function pick(form: HTMLFormElement, files: File[]) {
  const input = form.querySelector('input[type="file"]') as HTMLInputElement
  const transfer = new DataTransfer()
  for (const file of files) transfer.items.add(file)
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  for (let index = 0; index < 5; index += 1) await tick()
}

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

describe('FileUpload form association', () => {
  it('submits the picked files under the name and renders the template for each', async () => {
    const { form, list } = mount()
    await tick()
    expect(form.querySelector('input[type="file"]')).not.toHaveAttribute('name')
    expect(submitted(form)).toEqual([])
    await pick(form, [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')])
    expect(names(list)).toEqual(['a.txt', 'b.txt'])
    expect(submitted(form)).toEqual([
      ['files', 'a.txt'],
      ['files', 'b.txt'],
    ])
    list.querySelector('button')!.click()
    await tick()
    expect(names(list)).toEqual(['b.txt'])
    expect(submitted(form)).toEqual([['files', 'b.txt']])
  })

  it('goes back to no files on reset', async () => {
    const { form, list } = mount()
    await tick()
    await pick(form, [new File(['a'], 'a.txt')])
    expect(submitted(form)).toEqual([['files', 'a.txt']])
    const changes = changesOnReset(form, 'file-upload')
    form.reset()
    await tick()
    expect(changes).toEqual([[]])
    expect(submitted(form)).toEqual([])
    expect(names(list)).toEqual([])
  })

  it('keeps the files when an ancestor calls preventDefault() on the reset', async () => {
    const { form, list } = mount()
    await tick()
    await pick(form, [new File(['a'], 'a.txt')])
    await resetCancelled(form)
    expect(submitted(form)).toEqual([['files', 'a.txt']])
    expect(names(list)).toEqual(['a.txt'])
  })
})
