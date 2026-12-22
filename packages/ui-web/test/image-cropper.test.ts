import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/image-cropper/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function imageUrl() {
  const canvas = document.createElement('canvas')
  canvas.width = 200
  canvas.height = 100
  canvas.getContext('2d')!.fillRect(0, 0, 200, 100)
  return canvas.toDataURL('image/png')
}

async function mount({ around = '$' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-image-cropper name="crop" aria-label="Crop">
      <hamur-image-cropper-viewport style="display: block; width: 200px; height: 100px">
        <hamur-image-cropper-image><img alt="" /></hamur-image-cropper-image>
        <hamur-image-cropper-area></hamur-image-cropper-area>
      </hamur-image-cropper-viewport>
    </hamur-image-cropper>`,
  )}</form>`
  const image = container.querySelector('hamur-image-cropper-image') as HTMLElement & {
    src: string
  }
  image.src = imageUrl()
  document.body.append(container)
  const img = container.querySelector('img')!
  if (!img.complete) await new Promise((resolve) => img.addEventListener('load', resolve))
  for (let index = 0; index < 10; index += 1) await tick()
  return {
    form: container.querySelector('form')!,
    fieldset: container.querySelector('fieldset'),
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('ImageCropper form association', () => {
  it('has no hidden input and submits the crop under the name once the image is ready', async () => {
    const { form } = await mount()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    const entries = submitted(form)
    expect(entries.map(([name]) => name)).toEqual(['crop'])
    const crop = JSON.parse(entries[0][1] as string)
    expect(crop).toEqual(
      expect.objectContaining({ x: expect.any(Number), width: expect.any(Number), zoom: 1 }),
    )
  })

  it('keeps the crop when an ancestor cancels the reset of a real press', async () => {
    const { form } = await mount()
    const before = submitted(form)
    form.querySelector<HTMLElement>('hamur-image-cropper-area')!.focus()
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}{ArrowLeft}')
    await tick()
    const moved = submitted(form)
    expect(moved).not.toEqual(before)
    const button = document.createElement('button')
    button.type = 'reset'
    button.textContent = 'Reset'
    form.append(button)
    const cancel = vi.fn((event: Event) => event.preventDefault())
    document.addEventListener('reset', cancel, { once: true })
    await userEvent.click(button)
    await tick()
    await tick()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(submitted(form)).toEqual(moved)
  })

  it('submits nothing inside a disabled fieldset', async () => {
    const { form, fieldset } = await mount({ around: '<fieldset>$</fieldset>' })
    expect(submitted(form)).toHaveLength(1)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
