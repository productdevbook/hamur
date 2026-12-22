import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset } from './reset-events'
import '../src/signature-pad/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const STROKE = {
  pointerType: 'mouse',
  points: [
    { x: 10, y: 10, pressure: 0.5 },
    { x: 60, y: 40, pressure: 0.5 },
  ],
}

function mount() {
  const container = document.createElement('div')
  container.innerHTML = `<form>
    <hamur-signature-pad name="signature" format="json" aria-label="Signature">
      <hamur-signature-pad-control style="display: block; width: 200px; height: 100px">
        <hamur-signature-pad-strokes><svg></svg></hamur-signature-pad-strokes>
      </hamur-signature-pad-control>
      <hamur-signature-pad-clear><button type="button">Clear</button></hamur-signature-pad-clear>
    </hamur-signature-pad>
  </form>`
  const root = container.querySelector('hamur-signature-pad') as HTMLElement & {
    defaultValue: unknown
  }
  root.defaultValue = [STROKE]
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    control: container.querySelector('hamur-signature-pad-control') as HTMLElement,
    clear: container.querySelector('button')!,
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

function press(control: HTMLElement, type: string, x: number, y: number) {
  const box = control.getBoundingClientRect()
  control.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: box.left + x,
      clientY: box.top + y,
      pressure: 0.5,
    }),
  )
}

it('keeps each Clear button label from the first render without rewriting it', async () => {
  const template = document.createElement('template')
  template.innerHTML = `<hamur-signature-pad aria-label="Signature">
    <hamur-signature-pad-clear><button aria-label="Clear"></button></hamur-signature-pad-clear>
    <hamur-signature-pad-clear><button aria-label="Erase"></button></hamur-signature-pad-clear>
  </hamur-signature-pad>`
  const buttons = [...template.content.querySelectorAll('button')]
  const labels = () => buttons.map((button) => button.getAttribute('aria-label'))
  expect(labels()).toEqual(['Clear', 'Erase'])
  const writes: MutationRecord[] = []
  const observer = new MutationObserver((records) => writes.push(...records))
  for (const button of buttons) observer.observe(button, { attributeFilter: ['aria-label'] })
  document.body.append(template.content)
  await tick()
  observer.disconnect()
  expect(buttons.map((button) => button.hasAttribute('data-slot'))).toEqual([true, true])
  expect(writes).toEqual([])
  expect(labels()).toEqual(['Clear', 'Erase'])
})

describe('SignaturePad form association', () => {
  it('has no hidden input and submits the strokes under the name', async () => {
    const { form, control } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([['signature', JSON.stringify([STROKE])]])
    press(control, 'pointerdown', 100, 50)
    press(control, 'pointermove', 150, 70)
    press(control, 'pointerup', 150, 70)
    await tick()
    const [[name, value]] = submitted(form)
    expect(name).toBe('signature')
    expect(JSON.parse(value as string)).toHaveLength(2)
  })

  it('submits an empty value after Clear and the defaultValue again on reset', async () => {
    const { form, clear } = mount()
    await tick()
    clear.click()
    await tick()
    expect(submitted(form)).toEqual([['signature', '']])
    const changes = changesOnReset(form, 'signature-pad')
    form.reset()
    await tick()
    expect(changes).toEqual([[STROKE]])
    expect(submitted(form)).toEqual([['signature', JSON.stringify([STROKE])]])
  })
})
