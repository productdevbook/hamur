// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPasswordInputProps, getPasswordToggleProps } from '@hamur/ui-core'
import type { PasswordInputChangeEventDetails } from '@hamur/ui-core'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { PasswordInputController } from '../src'

/**
 * The DOM glue of Password Input without a framework. A small adapter holds the visibility, wires
 * the Toggle's click through core's props and calls `applyVisible` after each render as an
 * adapter's layout effect does. jsdom keeps the selection across a type switch, so the Input's
 * `type` setter moves the caret to 0 as a browser does, and the restore is what puts it back.
 */

const controllers: PasswordInputController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  resetWarnings()
  vi.restoreAllMocks()
})

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))

interface Options {
  visible?: boolean
  controlled?: boolean
  cancel?: boolean
  disabled?: boolean
  html?: string
}

function setup(options: Options = {}) {
  document.body.innerHTML =
    options.html ??
    '<form id="f"><div><input id="pw" value="hunter2secret"><button id="t" type="button">Show</button></div></form>' +
      '<button id="outside">Outside</button>'
  const input = document.getElementById('pw') as HTMLInputElement
  const typeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type')!
  Object.defineProperty(input, 'type', {
    configurable: true,
    get: () => typeSetter.get!.call(input),
    set(value: string) {
      typeSetter.set!.call(input, value)
      input.setSelectionRange(0, 0)
    },
  })
  const toggle = document.getElementById('t') as HTMLButtonElement
  const state = { visible: options.visible ?? false }
  const onVisibleChange = vi.fn((_visible: boolean, details: PasswordInputChangeEventDetails) => {
    if (options.cancel) {
      details.cancel()
    }
  })

  const controller = new PasswordInputController(() => ({
    visible: state.visible,
    disabled: options.disabled ?? false,
    change(visible, details) {
      onVisibleChange(visible, details)
      if (!details.isCanceled && !options.controlled) {
        state.visible = visible
        render()
      }
    },
  }))
  controllers.push(controller)

  function render() {
    controller.applyVisible(state.visible)
  }

  toggle.addEventListener('click', (event) => {
    getPasswordToggleProps({
      visible: state.visible,
      disabled: options.disabled ?? false,
      controlsId: input.id,
      label: 'Show password',
      hideUntilHydrated: false,
      onVisibleChange: (visible, details) => controller.request(visible, details),
    }).onClick(event)
  })

  input.setAttribute('type', getPasswordInputProps({ visible: state.visible }).type)
  controller.setInputElement(input)
  controller.setToggleElement(toggle)
  controller.connect()
  render()

  return { controller, input, toggle, state, onVisibleChange, render }
}

function pointerDown(target: Element) {
  const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true })
  return target.dispatchEvent(event)
}

function pointerClick(target: HTMLElement) {
  pointerDown(target)
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
}

function keyboardClick(target: HTMLElement) {
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))
}

function submit(form: HTMLFormElement) {
  return form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

function pageShow(persisted: boolean) {
  const event = new Event('pageshow')
  Object.defineProperty(event, 'persisted', { value: persisted })
  window.dispatchEvent(event)
}

describe('PasswordInputController', () => {
  describe('the Toggle', () => {
    it('requests the change with trigger-press and the Toggle as trigger', () => {
      const { input, toggle, onVisibleChange } = setup()
      expect(input.type).toBe('password')
      pointerClick(toggle)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      const [visible, details] = onVisibleChange.mock.calls[0]
      expect(visible).toBe(true)
      expect(details.reason).toBe('trigger-press')
      expect(details.trigger).toBe(toggle)
      expect(input.type).toBe('text')
      pointerClick(toggle)
      expect(onVisibleChange.mock.calls[1][0]).toBe(false)
      expect(input.type).toBe('password')
    })

    it('prevents the pointerdown while the Input is focused, so it keeps focus', () => {
      const { input, toggle } = setup()
      input.focus()
      expect(document.activeElement).toBe(input)
      expect(pointerDown(toggle)).toBe(false)
    })

    it('does not prevent the pointerdown while the Input is not focused', () => {
      const { toggle } = setup()
      expect(document.activeElement).toBe(document.body)
      expect(pointerDown(toggle)).toBe(true)
    })

    it('focuses the Input after a pointer press', () => {
      const { input, toggle } = setup()
      toggle.focus()
      expect(document.activeElement).toBe(toggle)
      pointerClick(toggle)
      expect(document.activeElement).toBe(input)
    })

    it('leaves focus on the Toggle after a keyboard press', () => {
      const { input, toggle } = setup()
      toggle.focus()
      keyboardClick(toggle)
      expect(input.type).toBe('text')
      expect(document.activeElement).toBe(toggle)
    })

    it('treats a click after an abandoned pointer press and a key as a keyboard press', () => {
      const { toggle } = setup()
      toggle.focus()
      pointerDown(toggle)
      keyboardClick(toggle)
      expect(document.activeElement).toBe(toggle)
    })

    it('neither focuses the Input nor requests a change while disabled', () => {
      const { input, toggle, onVisibleChange } = setup({ disabled: true })
      toggle.focus()
      pointerClick(toggle)
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(toggle)
      expect(input.type).toBe('password')
    })

    it('keeps the state when the change is canceled', () => {
      const { input, toggle, state, onVisibleChange } = setup({ cancel: true })
      pointerClick(toggle)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(state.visible).toBe(false)
      expect(input.type).toBe('password')
    })
  })

  describe('the selection', () => {
    it('restores a caret after a pointer press', () => {
      const { input, toggle } = setup()
      input.focus()
      input.setSelectionRange(4, 4)
      pointerClick(toggle)
      expect(input.type).toBe('text')
      expect(document.activeElement).toBe(input)
      expect(input.selectionStart).toBe(4)
      expect(input.selectionEnd).toBe(4)
    })

    it('restores a backward range in both directions', () => {
      const { input, toggle } = setup()
      input.focus()
      input.setSelectionRange(2, 7, 'backward')
      pointerClick(toggle)
      expect([input.selectionStart, input.selectionEnd, input.selectionDirection]).toEqual([
        2,
        7,
        'backward',
      ])
      pointerClick(toggle)
      expect(input.type).toBe('password')
      expect([input.selectionStart, input.selectionEnd, input.selectionDirection]).toEqual([
        2,
        7,
        'backward',
      ])
    })

    it('keeps the selection after a keyboard press, with focus on the Toggle', () => {
      const { input, toggle } = setup()
      input.setSelectionRange(1, 6, 'backward')
      toggle.focus()
      keyboardClick(toggle)
      expect(input.type).toBe('text')
      expect(document.activeElement).toBe(toggle)
      expect([input.selectionStart, input.selectionEnd, input.selectionDirection]).toEqual([
        1,
        6,
        'backward',
      ])
    })

    it('keeps the selection when a controlled visibility switches the type', () => {
      const { input, state, render } = setup({ controlled: true })
      input.focus()
      input.setSelectionRange(3, 5)
      state.visible = true
      render()
      expect(input.type).toBe('text')
      expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5])
    })
  })

  describe('the form', () => {
    it('hides on submit with form-submit, and the type is password inside the event', () => {
      const { input, onVisibleChange } = setup({ visible: true })
      const form = input.form!
      let typeInSubmit = ''
      document.addEventListener('submit', () => {
        typeInSubmit = input.type
      })
      submit(form)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][0]).toBe(false)
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('form-submit')
      expect(onVisibleChange.mock.calls[0][1].trigger).toBeUndefined()
      expect(typeInSubmit).toBe('password')
    })

    it('writes the type on submit before a controlled Root renders', () => {
      const { input } = setup({ visible: true, controlled: true })
      submit(input.form!)
      expect(input.type).toBe('password')
    })

    it('keeps text when the submit hide is canceled', () => {
      const { input, onVisibleChange } = setup({ visible: true, cancel: true })
      submit(input.form!)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(input.type).toBe('text')
    })

    it('hides on submit even when the submit is prevented', () => {
      const { input, onVisibleChange } = setup({ visible: true })
      input.form!.addEventListener('submit', (event) => event.preventDefault())
      submit(input.form!)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(input.type).toBe('password')
    })

    it('fires nothing when already hidden', async () => {
      const { input, onVisibleChange } = setup()
      submit(input.form!)
      input.form!.reset()
      await nextTask()
      pageShow(true)
      expect(onVisibleChange).not.toHaveBeenCalled()
    })

    it('hides on reset with form-reset after the dispatch', async () => {
      const { input, onVisibleChange } = setup({ visible: true })
      input.form!.reset()
      expect(onVisibleChange).not.toHaveBeenCalled()
      await nextTask()
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('form-reset')
      expect(input.type).toBe('password')
    })

    it('does not hide on a reset a later listener prevents', async () => {
      const { input, onVisibleChange } = setup({ visible: true })
      document.addEventListener('reset', (event) => event.preventDefault(), { once: true })
      input.form!.reset()
      await nextTask()
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input.type).toBe('text')
    })

    it('listens on the form the `form` attribute names', () => {
      const { onVisibleChange } = setup({
        visible: true,
        html: '<form id="f"></form><div><input id="pw" form="f"><button id="t" type="button">Show</button></div>',
      })
      submit(document.getElementById('f') as HTMLFormElement)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
    })

    it('re-binds when the form changes', () => {
      const { input, controller, onVisibleChange } = setup({
        visible: true,
        html:
          '<form id="a"></form><form id="b"></form>' +
          '<input id="pw" form="a"><button id="t" type="button">Show</button>',
      })
      input.setAttribute('form', 'b')
      controller.update()
      submit(document.getElementById('a') as HTMLFormElement)
      expect(onVisibleChange).not.toHaveBeenCalled()
      submit(document.getElementById('b') as HTMLFormElement)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('pageshow', () => {
    it('hides with page-restore when persisted', () => {
      const { input, onVisibleChange } = setup({ visible: true })
      pageShow(false)
      expect(onVisibleChange).not.toHaveBeenCalled()
      pageShow(true)
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('page-restore')
      expect(input.type).toBe('password')
    })
  })

  describe('dispose', () => {
    it('removes every listener', async () => {
      const { controller, input, toggle, onVisibleChange } = setup({ visible: true })
      controller.dispose()
      submit(input.form!)
      input.form!.reset()
      await nextTask()
      pageShow(true)
      input.focus()
      expect(pointerDown(toggle)).toBe(true)
      expect(onVisibleChange).not.toHaveBeenCalled()
    })
  })

  describe('development warning', () => {
    it('warns once for a Toggle inside a label', () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setup({
        html: '<form><label>Password <input id="pw"><button id="t" type="button">Show</button></label></form>',
      })
      expect(spy).toHaveBeenCalledTimes(1)
      expect(String(spy.mock.calls[0].join(' '))).toContain('inside a `label`')
    })

    it('does not warn for a Toggle beside the Input', () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setup()
      expect(spy).not.toHaveBeenCalled()
    })
  })
})
