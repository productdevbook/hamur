import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  Page,
  WithMenu,
  WithModal,
  activeElement,
  byTestId,
  createElement,
  createShadowHost,
  getHotkeyKeys,
  isMarked,
  isValidHotkey,
  matchesHotkey,
  ported,
  registerHotkey,
} from './fixtures'
import type { RegisterHotkeyOptions } from './fixtures'

/**
 * `apple` is read from `platform.os.apple` at each keydown (decision 85 row 6); the suite stands in
 * for it the way the Masked Input suite does.
 */
const platformState = vi.hoisted(() => ({ apple: false }))

vi.mock('../../../../packages/ui-utils/src/platform/index.ts', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    platform: {
      ...actual.platform,
      os: {
        ...actual.platform.os,
        get mac() {
          return platformState.apple
        },
        get ios() {
          return false
        },
        get apple() {
          return platformState.apple
        },
        get windows() {
          return false
        },
        get android() {
          return false
        },
        get linux() {
          return !platformState.apple
        },
      },
    },
  }
})

afterEach(() => {
  platformState.apple = false
})

type KeyInit = Record<string, unknown> & { key: string }

const K = { key: 'k', code: 'KeyK' }

/** Mod, as the platform the suite stands in for reads it. */
const mod = () => (platformState.apple ? { metaKey: true } : { ctrlKey: true })
const modK = () => ({ ...K, ...mod() })

const MARKED_MESSAGE = /Base UI: .*Ctrl\+K/s

/**
 * A keydown at `target` (default: the focused element) that bubbles through shadow roots; returns
 * whether it was prevented. Dispatched by hand: the upstream `fireEvent` refuses a target that is
 * not `document.activeElement`, which a focus inside a shadow root never is.
 */
async function press(init: KeyInit, target: Element = activeElement()) {
  return dispatch('keydown', init, target)
}

async function dispatch(type: string, init: KeyInit, target: Element) {
  let prevented = false
  await act(async () => {
    const event = new KeyboardEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    })
    target.dispatchEvent(event)
    prevented = event.defaultPrevented
  })
  return prevented
}

const focus = (id: string) =>
  act(async () => {
    byTestId(id).focus()
  })

/** Registers `hotkey` and removes it when the test ends. */
function register(
  hotkey: string,
  options: RegisterHotkeyOptions = {},
  callback: (event: KeyboardEvent) => void = vi.fn(),
) {
  const cleanup = registerHotkey(hotkey, callback, options)
  onTestFinished(cleanup)
  return { fn: callback as ReturnType<typeof vi.fn>, cleanup }
}

const keyboardEvent = (init: KeyInit) => new KeyboardEvent('keydown', init)

const hostProps = (fn: () => void, extra: Record<string, unknown> = {}) => ({
  hotkey: 'Mod+K',
  onHotkey: fn,
  ...extra,
})

const altGr = (key: string, code: string) => ({
  key,
  code,
  ctrlKey: true,
  altKey: true,
  modifierAltGraph: true,
})

const createButton = () => {
  const element = createElement('button')
  onTestFinished(() => element.remove())
  return element
}

const noop = () => {}

const preventKey = (event: Event) => event.preventDefault()
const stopKey = (event: Event) => event.stopPropagation()

function setupControl(options: RegisterHotkeyOptions = {}) {
  const wrapper = createElement('div')
  onTestFinished(() => wrapper.remove())
  const control = createElement('button', wrapper)
  const registration = register('Mod+K', { control, ...options })
  return { control, wrapper, ...registration }
}

describe.skipIf(!ported)('hotkeys', () => {
  const { render } = createRenderer()

  describe('syntax', () => {
    it.each([
      'K',
      'k',
      'Mod+K',
      'Shift+Mod+P',
      'Control+Alt+Shift+Meta+K',
      '7',
      'Shift+2',
      '?',
      '/',
      'é',
      'Plus',
      'Control+Plus',
      'Space',
      'Enter',
      'Escape',
      'ArrowUp',
      'F1',
      'F24',
      'Delete',
      'PageDown',
      'Alt+ArrowUp Alt+K',
    ])('accepts %s', (hotkey) => {
      expect(isValidHotkey(hotkey)).toBe(true)
    })

    it.each([
      { name: 'an empty string', hotkey: '' },
      { name: 'Ctrl', hotkey: 'Ctrl+K' },
      { name: 'Cmd', hotkey: 'Cmd+K' },
      { name: 'Option', hotkey: 'Option+K' },
      { name: 'a lowercase mod', hotkey: 'mod+K' },
      { name: 'AltGraph', hotkey: 'AltGraph+K' },
      { name: 'a modifier twice', hotkey: 'Control+Control+K' },
      { name: 'no key', hotkey: 'Control+' },
      { name: 'a modifier as the key', hotkey: 'Control+Shift' },
      { name: 'two keys', hotkey: 'K+L' },
      { name: 'a wrongly cased named key', hotkey: 'enter' },
      { name: 'Tab', hotkey: 'Tab' },
      { name: 'Tab with a modifier', hotkey: 'Shift+Tab' },
      { name: 'Dead', hotkey: 'Dead' },
      { name: 'Process', hotkey: 'Process' },
      { name: 'Unidentified', hotkey: 'Unidentified' },
      { name: 'Shift with a slash', hotkey: 'Shift+/' },
      { name: 'an invalid alternative after a valid one', hotkey: 'Control+K Ctrl+L' },
    ])('refuses $name without warning', async ({ hotkey }) => {
      await expect(async () => {
        expect(isValidHotkey(hotkey)).toBe(false)
      }).not.toWarnDev()
    })

    it('warns once per string in development, registers nothing and returns a cleanup', async () => {
      const addListener = vi.spyOn(window, 'addEventListener')
      onTestFinished(() => addListener.mockRestore())
      const fn = vi.fn()
      let cleanup = noop

      await expect(async () => {
        cleanup = registerHotkey('Ctrl+K', fn)
      }).toWarnDev(MARKED_MESSAGE)

      expect(typeof cleanup).toBe('function')
      expect(() => cleanup()).not.toThrow()
      expect(addListener.mock.calls.filter(([type]) => type === 'keydown')).toEqual([])
      await press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body)
      expect(fn).not.toHaveBeenCalled()

      await expect(async () => {
        registerHotkey('Ctrl+K', fn)()
      }).not.toWarnDev()

      await expect(async () => {
        registerHotkey('Cmd+K', fn)()
      }).toWarnDev(/Cmd\+K/)
    })

    it('writes no aria-keyshortcuts for an invalid hotkey', async () => {
      const control = createButton()

      await expect(async () => {
        registerHotkey('Ctrl+K', vi.fn(), { control })()
      }).toWarnDev(MARKED_MESSAGE)

      expect(control).not.toHaveAttribute('aria-keyshortcuts')
    })
  })

  describe('matchesHotkey', () => {
    it.each([
      { name: 'matches', hotkey: 'Control+K', init: { ...K, ctrlKey: true }, expected: true },
      {
        name: 'does not match a letter without Control',
        hotkey: 'Control+K',
        init: K,
        expected: false,
      },
      {
        name: 'matches the second alternative',
        hotkey: 'Control+J Alt+K',
        init: { ...K, altKey: true },
        expected: true,
      },
      {
        name: 'does not match an invalid hotkey',
        hotkey: 'Ctrl+K',
        init: { ...K, ctrlKey: true },
        expected: false,
      },
    ])('$name', async ({ hotkey, init, expected }) => {
      await expect(async () => {
        expect(matchesHotkey(keyboardEvent(init), hotkey, { apple: false })).toBe(expected)
      }).not.toWarnDev()
    })

    it.each([
      { apple: false, down: { ctrlKey: true }, up: { metaKey: true } },
      { apple: true, down: { metaKey: true }, up: { ctrlKey: true } },
    ])('takes Mod from apple $apple', ({ apple, down, up }) => {
      expect(matchesHotkey(keyboardEvent({ ...K, ...down }), 'Mod+K', { apple })).toBe(true)
      expect(matchesHotkey(keyboardEvent({ ...K, ...up }), 'Mod+K', { apple })).toBe(false)
    })

    it.each([{ apple: false }, { apple: true }])(
      'detects the platform with no option, apple $apple',
      ({ apple }) => {
        platformState.apple = apple

        expect(matchesHotkey(keyboardEvent(modK()), 'Mod+K')).toBe(true)
        expect(
          matchesHotkey(
            keyboardEvent({ ...K, ...(apple ? { ctrlKey: true } : { metaKey: true }) }),
            'Mod+K',
          ),
        ).toBe(false)
      },
    )
  })

  describe('getHotkeyKeys', () => {
    it.each([
      { hotkey: 'Mod+K', apple: true, expected: [['Meta', 'K']] },
      { hotkey: 'Mod+K', apple: false, expected: [['Control', 'K']] },
      { hotkey: 'Shift+Mod+P', apple: true, expected: [['Shift', 'Meta', 'P']] },
      { hotkey: 'Shift+Mod+P', apple: false, expected: [['Control', 'Shift', 'P']] },
      { hotkey: '?', apple: true, expected: [['?']] },
      { hotkey: 'Control+Plus', apple: false, expected: [['Control', 'Plus']] },
      {
        hotkey: 'Alt+ArrowUp Alt+K',
        apple: false,
        expected: [
          ['Alt', 'ArrowUp'],
          ['Alt', 'K'],
        ],
      },
      { hotkey: 'Ctrl+K', apple: false, expected: [] },
    ])('returns $expected for $hotkey with apple $apple', ({ hotkey, apple, expected }) => {
      expect(getHotkeyKeys(hotkey, { apple })).toEqual(expected)
    })

    it.each([
      { apple: false, expected: [['Control', 'K']] },
      { apple: true, expected: [['Meta', 'K']] },
    ])(
      'resolves Mod from the detected platform with no option, apple $apple',
      ({ apple, expected }) => {
        platformState.apple = apple

        expect(getHotkeyKeys('Mod+K')).toEqual(expected)
      },
    )
  })

  describe('document target', () => {
    it('runs the callback once with the event and prevents the default action', async () => {
      await render(<Page />)
      await focus('button')
      const defaultPrevented: boolean[] = []
      const { fn } = register('Mod+K', {}, (event) => {
        defaultPrevented.push(event.defaultPrevented)
      })
      const spy = vi.fn(fn)
      register('Mod+J', {}, spy)

      const prevented = await press(modK())

      expect(prevented).toBe(true)
      expect(defaultPrevented).toEqual([true])
      expect(spy).not.toHaveBeenCalled()
    })

    it('passes the keydown event to the callback', async () => {
      await render(<Page />)
      await focus('button')
      const { fn } = register('Mod+K')

      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
      expect(fn.mock.calls[0][0]).toBeInstanceOf(KeyboardEvent)
      expect(fn.mock.calls[0][0].type).toBe('keydown')
      expect(fn.mock.calls[0][0].key).toBe('k')
      expect(fn.mock.calls[0][0].target).toBe(byTestId('button'))
    })

    it('does not run after the cleanup and does not prevent the key', async () => {
      await render(<Page />)
      await focus('button')
      const { fn, cleanup } = register('Mod+K')
      expect(await press(modK())).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)

      cleanup()
      const prevented = await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(false)
    })

    it('runs on a key whose event came from a focused element anywhere in the page', async () => {
      await render(<Page />)
      await focus('in-inner')
      const { fn } = register('Mod+K')

      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('runs on a keydown with nothing focused', async () => {
      const { fn } = register('Mod+K')
      expect(document.activeElement).toBe(document.body)

      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'a keyup', type: 'keyup' },
      { name: 'a keypress', type: 'keypress' },
    ] as const)('does not run for $name of the key', async ({ type }) => {
      const { fn } = register('Mod+K')

      const prevented = await dispatch(type, modK(), document.body)

      expect(prevented).toBe(false)
      expect(fn).not.toHaveBeenCalled()
    })

    it('does not stop the propagation of the event', async () => {
      let event: KeyboardEvent | undefined
      register('Mod+K', {}, (received) => {
        event = received
      })

      await press(modK(), document.body)

      expect(event?.cancelBubble).toBe(false)
    })
  })

  describe('cleanup', () => {
    it('is idempotent and leaves a later registration alone', async () => {
      const first = vi.fn()
      const cleanupFirst = registerHotkey('Mod+K', first)
      onTestFinished(cleanupFirst)
      cleanupFirst()
      const second = register('Mod+K', {}, first)

      expect(() => cleanupFirst()).not.toThrow()
      await press(modK(), document.body)

      expect(second.fn).toHaveBeenCalledTimes(1)
    })

    it('keeps two registrations of one callback apart', async () => {
      const fn = vi.fn()
      const a = register('Mod+K', {}, fn)
      register('Mod+K', {}, fn)

      a.cleanup()
      await press(modK(), document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('removes the control attribute with the registration', async () => {
      const control = createElement('button')
      onTestFinished(() => control.remove())
      const { cleanup } = register('Mod+K', { control })
      expect(control).toHaveAttribute('aria-keyshortcuts', 'Control+K')

      cleanup()

      expect(control).not.toHaveAttribute('aria-keyshortcuts')
    })
  })

  describe('lifecycle of a framework component', () => {
    it('registers when the component mounts', async () => {
      const fn = vi.fn()
      await render(<Page host={hostProps(fn)} />)
      await focus('button')

      const prevented = await press(modK())

      expect(prevented).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('cleans up when the component unmounts and the page stays', async () => {
      const fn = vi.fn()
      const { setProps } = await render(<Page host={hostProps(fn)} />)
      await focus('button')
      expect(await press(modK())).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)

      await setProps({ host: null })
      expect(screen.queryByTestId('host')).toBeNull()
      const prevented = await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(false)
    })

    it('cleans up when the whole tree unmounts', async () => {
      const fn = vi.fn()
      const { unmount } = await render(<Page host={hostProps(fn)} />)
      expect(await press(modK(), document.body)).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)

      unmount()
      const prevented = await press(modK(), document.body)

      expect(fn).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(false)
    })

    it('removes the window listener when the last component unmounts', async () => {
      const addListener = vi.spyOn(window, 'addEventListener')
      const removeListener = vi.spyOn(window, 'removeEventListener')
      onTestFinished(() => {
        addListener.mockRestore()
        removeListener.mockRestore()
      })
      const listeners = (spy: typeof addListener) =>
        spy.mock.calls.filter(([type]) => type === 'keydown').map(([, listener]) => listener)
      const active = () => {
        const removed = listeners(removeListener)
        return listeners(addListener).filter((listener) => !removed.includes(listener))
      }
      const { unmount } = await render(<Page host={hostProps(vi.fn())} />)
      expect(active()).toHaveLength(1)

      unmount()

      expect(active()).toHaveLength(0)
    })

    it('writes aria-keyshortcuts on the control while mounted and removes it on unmount', async () => {
      const { setProps } = await render(
        <Page host={hostProps(vi.fn(), { controlId: 'in-outer' })} />,
      )
      expect(byTestId('in-outer')).toHaveAttribute('aria-keyshortcuts', 'Control+K')

      await setProps({ host: null })

      expect(byTestId('in-outer')).not.toHaveAttribute('aria-keyshortcuts')
    })

    it('runs the callback of the component that mounted last when two mount', async () => {
      const first = vi.fn()
      const second = vi.fn()
      const { setProps } = await render(<Page host={hostProps(first)} />)
      const unregister = register('Mod+K', {}, second)

      await press(modK(), document.body)
      expect(second).toHaveBeenCalledTimes(1)
      expect(first).not.toHaveBeenCalled()

      unregister.cleanup()
      await press(modK(), document.body)
      expect(first).toHaveBeenCalledTimes(1)
      await setProps({ host: null })
    })
  })

  describe('Mod', () => {
    it.each([
      { name: 'Control', apple: false, flag: { ctrlKey: true }, wrong: { metaKey: true } },
      { name: 'Meta', apple: true, flag: { metaKey: true }, wrong: { ctrlKey: true } },
    ])('is $name when apple is $apple', async ({ apple, flag, wrong }) => {
      platformState.apple = apple
      const { fn } = register('Mod+K')

      expect(await press({ ...K, ...wrong }, document.body)).toBe(false)
      expect(fn).not.toHaveBeenCalled()
      expect(await press({ ...K, ...flag }, document.body)).toBe(true)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { apple: false, expected: 'Control+K' },
      { apple: true, expected: 'Meta+K' },
    ])(
      'is written as $expected on the control when apple is $apple',
      async ({ apple, expected }) => {
        platformState.apple = apple
        const control = createElement('button')
        onTestFinished(() => control.remove())

        register('Mod+K', { control })

        expect(control).toHaveAttribute('aria-keyshortcuts', expected)
      },
    )
  })

  describe('event', () => {
    it('does not run on an auto-repeat but still prevents the key', async () => {
      const { fn } = register('Mod+K')

      const prevented = await press({ ...modK(), repeat: true }, document.body)

      expect(prevented).toBe(true)
      expect(fn).not.toHaveBeenCalled()
      await press(modK(), document.body)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('runs on an auto-repeat with repeat: true', async () => {
      const { fn } = register('Mod+K', { repeat: true })

      await press({ ...modK(), repeat: true }, document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'isComposing', init: { isComposing: true } },
      { name: 'keyCode 229', init: { keyCode: 229 } },
      { name: 'the Process key', init: { key: 'Process' } },
    ])('ignores a keydown with $name and runs for the same key without it', async ({ init }) => {
      const { fn } = register('Mod+K')

      const prevented = await press({ ...modK(), ...init }, document.body)

      expect(prevented).toBe(false)
      expect(fn).not.toHaveBeenCalled()
      await press(modK(), document.body)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('does not prevent the default action with preventDefault: false and runs the callback', async () => {
      const { fn } = register('Mod+K', { preventDefault: false })

      const prevented = await press(modK(), document.body)

      expect(prevented).toBe(false)
      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('modifiers', () => {
    it.each([
      { name: 'K with Control down', hotkey: 'K', init: { ...K, ctrlKey: true } },
      { name: 'K with Alt down', hotkey: 'K', init: { ...K, altKey: true } },
      { name: 'K with Meta down', hotkey: 'K', init: { ...K, metaKey: true } },
      {
        name: 'Control+K with Alt also down',
        hotkey: 'Control+K',
        init: { ...K, ctrlKey: true, altKey: true },
      },
      {
        name: 'Control+K with Meta also down',
        hotkey: 'Control+K',
        init: { ...K, ctrlKey: true, metaKey: true },
      },
      {
        name: 'Alt+K with Control also down',
        hotkey: 'Alt+K',
        init: { ...K, ctrlKey: true, altKey: true },
      },
      { name: 'Meta+K with nothing down', hotkey: 'Meta+K', init: K },
      {
        name: 'ArrowUp with Shift down',
        hotkey: 'ArrowUp',
        init: { key: 'ArrowUp', shiftKey: true },
      },
      { name: 'Shift+ArrowUp without Shift', hotkey: 'Shift+ArrowUp', init: { key: 'ArrowUp' } },
      { name: 'K with Shift down', hotkey: 'K', init: { key: 'K', code: 'KeyK', shiftKey: true } },
      {
        name: 'Shift+K without Shift (Caps Lock)',
        hotkey: 'Shift+K',
        init: { key: 'K', code: 'KeyK' },
      },
    ])('does not run $name', async ({ hotkey, init }) => {
      const { fn } = register(hotkey, { editable: true })

      const prevented = await press(init, document.body)

      expect(prevented).toBe(false)
      expect(fn).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'K', hotkey: 'K', init: K },
      {
        name: 'Control+Alt+K',
        hotkey: 'Control+Alt+K',
        init: { ...K, ctrlKey: true, altKey: true },
      },
      { name: 'Alt+Meta+K', hotkey: 'Alt+Meta+K', init: { ...K, altKey: true, metaKey: true } },
      { name: 'Shift+K', hotkey: 'Shift+K', init: { key: 'K', code: 'KeyK', shiftKey: true } },
      { name: 'K with Caps Lock', hotkey: 'K', init: { key: 'K', code: 'KeyK' } },
      { name: 'Shift+ArrowUp', hotkey: 'Shift+ArrowUp', init: { key: 'ArrowUp', shiftKey: true } },
      {
        name: 'the same chord with the modifiers in another order',
        hotkey: 'Meta+Alt+Control+K',
        init: { ...K, ctrlKey: true, altKey: true, metaKey: true },
      },
    ])('runs for $name', async ({ hotkey, init }) => {
      const { fn } = register(hotkey)

      await press(init, document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('AltGr', () => {
    it.each([
      { name: 'E', hotkey: 'E', init: altGr('€', 'KeyE'), runs: 0 },
      { name: 'Control+Alt+E', hotkey: 'Control+Alt+E', init: altGr('€', 'KeyE'), runs: 0 },
      { name: 'the character it types', hotkey: '€', init: altGr('€', 'KeyE'), runs: 1 },
      { name: 'Q for the at sign', hotkey: 'Q', init: altGr('@', 'KeyQ'), runs: 0 },
      {
        name: 'Control+Alt+Q for the at sign',
        hotkey: 'Control+Alt+Q',
        init: altGr('@', 'KeyQ'),
        runs: 0,
      },
      { name: 'the at sign', hotkey: '@', init: altGr('@', 'KeyQ'), runs: 1 },
      {
        name: 'Alt+K for a dead key, by the position',
        hotkey: 'Alt+K',
        init: altGr('Dead', 'KeyK'),
        runs: 0,
      },
      {
        name: 'the digit 2 for the key that types a superscript two, by the position',
        hotkey: '2',
        init: altGr('²', 'Digit2'),
        runs: 0,
      },
    ])('runs $name with AltGr down: $runs', async ({ hotkey, init, runs }) => {
      const { fn } = register(hotkey, { editable: true })

      await press(init, document.body)

      expect(fn).toHaveBeenCalledTimes(runs)
    })

    it('runs Control+Alt+E for the same flags without AltGr', async () => {
      const { fn } = register('Control+Alt+E')

      await press({ key: 'e', code: 'KeyE', ctrlKey: true, altKey: true }, document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('keys', () => {
    it.each([
      {
        name: 'a Russian layout, by the position',
        hotkey: 'Mod+K',
        init: { key: 'л', code: 'KeyK' },
      },
      {
        name: 'a Greek layout, by the position',
        hotkey: 'Mod+K',
        init: { key: 'κ', code: 'KeyK' },
      },
      { name: 'a dead key, by the position', hotkey: 'Mod+E', init: { key: 'Dead', code: 'KeyE' } },
      { name: 'Dvorak, by the character', hotkey: 'Mod+T', init: { key: 't', code: 'KeyK' } },
      { name: 'US digits', hotkey: 'Mod+2', init: { key: '2', code: 'Digit2' } },
      {
        name: 'AZERTY digits, by the position',
        hotkey: 'Mod+2',
        init: { key: 'é', code: 'Digit2' },
      },
      {
        name: 'a US Shift+2, where the key types @',
        hotkey: 'Shift+Mod+2',
        init: { key: '@', code: 'Digit2', shiftKey: true },
      },
      {
        name: 'an AZERTY Shift+2, where the key types 2',
        hotkey: 'Shift+Mod+2',
        init: { key: '2', code: 'Digit2', shiftKey: true },
      },
      { name: 'Space', hotkey: 'Mod+Space', init: { key: ' ', code: 'Space' } },
      {
        name: 'Plus, typed with Shift',
        hotkey: 'Mod+Plus',
        init: { key: '+', code: 'Equal', shiftKey: true },
      },
      {
        name: 'Plus, typed without Shift',
        hotkey: 'Mod+Plus',
        init: { key: '+', code: 'NumpadAdd' },
      },
      { name: 'a named key', hotkey: 'Mod+ArrowUp', init: { key: 'ArrowUp', code: 'ArrowUp' } },
      { name: 'a function key', hotkey: 'Mod+F2', init: { key: 'F2', code: 'F2' } },
      {
        name: 'a symbol the key of which is where the US layout has another',
        hotkey: 'Mod+é',
        init: { key: 'é', code: 'Digit2' },
      },
    ])('runs Mod+key for $name', async ({ hotkey, init }) => {
      const { fn } = register(hotkey)

      await press({ ...init, ...mod() }, document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      {
        name: 'K for the Dvorak key labelled T in the K position',
        hotkey: 'Mod+K',
        init: { key: 't', code: 'KeyK' },
      },
      { name: 'Mod+2 for another digit', hotkey: 'Mod+2', init: { key: '3', code: 'Digit3' } },
      {
        name: 'a symbol for another key in its position',
        hotkey: 'Mod+/',
        init: { key: 'é', code: 'Slash' },
      },
      {
        name: 'a named key for another',
        hotkey: 'Mod+ArrowUp',
        init: { key: 'ArrowDown', code: 'ArrowDown' },
      },
      { name: 'Mod+Plus for a minus', hotkey: 'Mod+Plus', init: { key: '-', code: 'Minus' } },
    ])('does not run $name', async ({ hotkey, init }) => {
      const { fn } = register(hotkey)

      await press({ ...init, ...mod() }, document.body)

      expect(fn).not.toHaveBeenCalled()
    })

    it.each([
      { name: '2 on AZERTY', hotkey: '2', init: { key: 'é', code: 'Digit2' }, runs: 1 },
      {
        name: '2 on AZERTY with Shift',
        hotkey: '2',
        init: { key: '2', code: 'Digit2', shiftKey: true },
        runs: 0,
      },
      {
        name: 'Shift+2 without Shift',
        hotkey: 'Shift+2',
        init: { key: 'é', code: 'Digit2' },
        runs: 0,
      },
    ])('runs the digit $name: $runs', async ({ hotkey, init, runs }) => {
      const { fn } = register(hotkey)

      await press(init, document.body)

      expect(fn).toHaveBeenCalledTimes(runs)
    })

    it.each([
      { name: 'with Shift', init: { key: '?', code: 'Slash', shiftKey: true } },
      { name: 'without Shift', init: { key: '?', code: 'Slash' } },
      {
        name: 'on a layout where the key is another',
        init: { key: '?', code: 'Comma', shiftKey: true },
      },
    ])('matches a question mark $name', async ({ init }) => {
      const { fn } = register('?')

      await press(init, document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'a slash for the question mark', init: { key: '/', code: 'Slash' } },
      {
        name: 'the question mark with Control down',
        init: { key: '?', code: 'Slash', ctrlKey: true },
      },
    ])('does not match a question mark for $name', async ({ init }) => {
      const { fn } = register('?')

      await press(init, document.body)

      expect(fn).not.toHaveBeenCalled()
    })

    it('matches either alternative and runs once', async () => {
      const { fn } = register('Alt+ArrowUp Alt+K')

      await press({ key: 'ArrowUp', altKey: true }, document.body)
      await press({ ...K, altKey: true }, document.body)
      await press({ key: '˚', code: 'KeyK', altKey: true }, document.body)

      expect(fn).toHaveBeenCalledTimes(3)
    })
  })

  describe('listener', () => {
    it('adds one keydown listener to the window for all registrations, in the bubble phase', async () => {
      const addListener = vi.spyOn(window, 'addEventListener')
      onTestFinished(() => addListener.mockRestore())
      const section = createElement('section')
      onTestFinished(() => section.remove())

      register('Mod+K')
      register('Mod+J')
      register('Mod+K', { target: section })

      const added = addListener.mock.calls.filter(([type]) => type === 'keydown')
      expect(added).toHaveLength(1)
      const options = added[0][2]
      expect(typeof options === 'object' ? options?.capture : options).not.toBe(true)
    })

    it('removes the listener with the last cleanup and adds it again with the next registration', async () => {
      const addListener = vi.spyOn(window, 'addEventListener')
      const removeListener = vi.spyOn(window, 'removeEventListener')
      onTestFinished(() => {
        addListener.mockRestore()
        removeListener.mockRestore()
      })
      const calls = (spy: typeof addListener) =>
        spy.mock.calls.filter(([type]) => type === 'keydown').length

      const a = register('Mod+K')
      const b = register('Mod+J')
      a.cleanup()
      expect(calls(removeListener)).toBe(0)
      b.cleanup()
      expect(calls(removeListener)).toBe(1)
      expect(await press(modK(), document.body)).toBe(false)

      const c = register('Mod+K')
      expect(calls(addListener)).toBe(2)
      await press(modK(), document.body)

      expect(c.fn).toHaveBeenCalledTimes(1)
    })

    it('runs after a handler added to the document after the registration', async () => {
      const { fn } = register('Mod+K')
      const handler = vi.fn((event: Event) => event.preventDefault())
      document.addEventListener('keydown', handler)
      onTestFinished(() => document.removeEventListener('keydown', handler))

      const prevented = await press(modK(), document.body)

      expect(handler).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(true)
      expect(fn).not.toHaveBeenCalled()
    })

    it.each([
      {
        name: 'a document handler that prevents the default action',
        add: () => {
          const handler = preventKey
          document.addEventListener('keydown', handler)
          return () => document.removeEventListener('keydown', handler)
        },
      },
      {
        name: 'a document handler that stops propagation',
        add: () => {
          const handler = stopKey
          document.addEventListener('keydown', handler)
          return () => document.removeEventListener('keydown', handler)
        },
      },
      {
        name: 'a capture handler on the window that prevents the default action',
        add: () => {
          const handler = preventKey
          window.addEventListener('keydown', handler, true)
          return () => window.removeEventListener('keydown', handler, true)
        },
      },
    ])('skips a key handled by $name', async ({ add }) => {
      const { fn } = register('Mod+K')
      const remove = add()
      await press(modK(), document.body)
      expect(fn).not.toHaveBeenCalled()

      remove()
      await press(modK(), document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it("listens on the window of the target's document", async () => {
      const frame = createElement('iframe')
      onTestFinished(() => frame.remove())
      const frameDocument = frame.contentDocument as Document
      const inside = frameDocument.createElement('button')
      frameDocument.body.append(inside)
      const { fn } = register('Mod+K', { target: frameDocument })

      await press(modK(), document.body)
      expect(fn).not.toHaveBeenCalled()
      const prevented = await press(modK(), inside)

      expect(prevented).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('runs for a key a document handler saw without handling it', async () => {
      const { fn } = register('Mod+K')
      const handler = vi.fn()
      document.addEventListener('keydown', handler)
      onTestFinished(() => document.removeEventListener('keydown', handler))

      await press(modK(), document.body)

      expect(handler).toHaveBeenCalledTimes(1)
      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('handled keys', () => {
    it('skips a key the focused control handled with its own handler, and runs another key on it', async () => {
      await render(<Page />)
      await focus('handled')
      const handledKey = register('K')
      const otherKey = register('J')

      const prevented = await press({ key: 'k', code: 'KeyK' })
      await press({ key: 'j', code: 'KeyJ' })

      expect(prevented).toBe(true)
      expect(handledKey.fn).not.toHaveBeenCalled()
      expect(otherKey.fn).toHaveBeenCalledTimes(1)
    })

    it('runs the same key on a control with no handler of its own', async () => {
      await render(<Page />)
      await focus('button')
      const { fn } = register('K')

      await press({ key: 'k', code: 'KeyK' })

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('element target', () => {
    it.each([
      { name: 'inside it', inside: 'in-outer', outside: 'button' },
      { name: 'inside an element in it', inside: 'in-inner', outside: 'button' },
    ])('runs with focus $name and not with focus outside', async ({ inside, outside }) => {
      await render(<Page />)
      const { fn } = register('Mod+K', { target: byTestId('outer') })

      await focus(outside)
      expect(await press(modK())).toBe(false)
      expect(fn).not.toHaveBeenCalled()
      await focus(inside)
      expect(await press(modK())).toBe(true)

      expect(fn).toHaveBeenCalledTimes(1)
      await focus(outside)
      await press(modK())
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('runs for a keydown dispatched on the target itself', async () => {
      await render(<Page />)
      const { fn } = register('Mod+K', { target: byTestId('outer') })

      await press(modK(), byTestId('outer'))

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('nearest to focus', () => {
    it.each([
      { name: 'the document first', order: ['document', 'section'] },
      { name: 'the section first', order: ['section', 'document'] },
    ])('runs only the section with focus in it, registered with $name', async ({ order }) => {
      await render(<Page />)
      const fns = { document: vi.fn(), section: vi.fn() }
      for (const name of order as ('document' | 'section')[]) {
        register('Mod+K', name === 'section' ? { target: byTestId('outer') } : {}, fns[name])
      }

      await focus('in-outer')
      await press(modK())

      expect(fns.section).toHaveBeenCalledTimes(1)
      expect(fns.document).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'the document first', order: ['document', 'section'] },
      { name: 'the section first', order: ['section', 'document'] },
    ])(
      'runs only the document with focus outside the section, registered with $name',
      async ({ order }) => {
        await render(<Page />)
        const fns = { document: vi.fn(), section: vi.fn() }
        for (const name of order as ('document' | 'section')[]) {
          register('Mod+K', name === 'section' ? { target: byTestId('outer') } : {}, fns[name])
        }

        await focus('button')
        await press(modK())

        expect(fns.document).toHaveBeenCalledTimes(1)
        expect(fns.section).not.toHaveBeenCalled()
      },
    )

    it.each([
      { name: 'the outer first', order: ['outer', 'inner'] },
      { name: 'the inner first', order: ['inner', 'outer'] },
    ])('runs the inner element before the outer one, registered with $name', async ({ order }) => {
      await render(<Page />)
      const fns = { outer: vi.fn(), inner: vi.fn() }
      for (const name of order as ('outer' | 'inner')[]) {
        register('Mod+K', { target: byTestId(name) }, fns[name])
      }

      await focus('in-inner')
      await press(modK())
      expect(fns.inner).toHaveBeenCalledTimes(1)
      expect(fns.outer).not.toHaveBeenCalled()

      await focus('in-outer')
      await press(modK())
      expect(fns.outer).toHaveBeenCalledTimes(1)
      expect(fns.inner).toHaveBeenCalledTimes(1)
    })

    it('runs only the most recent of two on one target, then the earlier after its cleanup', async () => {
      const first = register('Mod+K')
      const second = register('Mod+K')

      await press(modK(), document.body)
      expect(second.fn).toHaveBeenCalledTimes(1)
      expect(first.fn).not.toHaveBeenCalled()

      second.cleanup()
      await press(modK(), document.body)

      expect(first.fn).toHaveBeenCalledTimes(1)
      expect(second.fn).toHaveBeenCalledTimes(1)
    })

    it('runs the registration the hotkey of which matches, not a nearer one for another hotkey', async () => {
      await render(<Page />)
      const near = register('Mod+J', { target: byTestId('outer') })
      const far = register('Mod+K')

      await focus('in-outer')
      await press(modK())

      expect(far.fn).toHaveBeenCalledTimes(1)
      expect(near.fn).not.toHaveBeenCalled()
    })

    it('runs the registration of an element on the path even when the document one is newer', async () => {
      await render(<Page />)
      const near = register('Mod+K', { target: byTestId('outer') })
      const far = register('Mod+K')

      await focus('in-outer')
      await press(modK())

      expect(near.fn).toHaveBeenCalledTimes(1)
      expect(far.fn).not.toHaveBeenCalled()
    })

    it('skips a nearer registration that is unavailable and runs the next one', async () => {
      await render(<Page />)
      const control = createElement('button')
      onTestFinished(() => control.remove())
      control.disabled = true
      const near = register('Mod+K', { target: byTestId('outer'), control })
      const far = register('Mod+K')

      await focus('in-outer')
      await press(modK())

      expect(far.fn).toHaveBeenCalledTimes(1)
      expect(near.fn).not.toHaveBeenCalled()
    })
  })

  describe('text entry', () => {
    const FIELDS = [
      { name: 'an input', id: 'input' },
      { name: 'a textarea', id: 'textarea' },
      { name: 'a contenteditable', id: 'editable' },
    ]

    it.each(FIELDS)('keeps K, Alt+K and Shift+K for $name', async ({ id }) => {
      await render(<Page />)
      const plain = register('K')
      const alt = register('Alt+K')
      const shift = register('Shift+K')
      await focus(id)
      expect(activeElement()).toBe(byTestId(id))

      const prevented = [
        await press({ ...K }),
        await press({ ...K, altKey: true }),
        await press({ key: 'K', code: 'KeyK', shiftKey: true }),
      ]

      expect(prevented).toEqual([false, false, false])
      expect(plain.fn).not.toHaveBeenCalled()
      expect(alt.fn).not.toHaveBeenCalled()
      expect(shift.fn).not.toHaveBeenCalled()
    })

    it('runs K, Alt+K and Shift+K with focus on a button', async () => {
      await render(<Page />)
      const plain = register('K')
      const alt = register('Alt+K')
      const shift = register('Shift+K')
      await focus('button')

      await press({ ...K })
      await press({ ...K, altKey: true })
      await press({ key: 'K', code: 'KeyK', shiftKey: true })

      expect(plain.fn).toHaveBeenCalledTimes(1)
      expect(alt.fn).toHaveBeenCalledTimes(1)
      expect(shift.fn).toHaveBeenCalledTimes(1)
    })

    it.each(FIELDS)('runs Mod+K and F2 in $name', async ({ id }) => {
      await render(<Page />)
      const save = register('Mod+K')
      const rename = register('F2')
      await focus(id)

      await press(modK())
      await press({ key: 'F2', code: 'F2' })

      expect(save.fn).toHaveBeenCalledTimes(1)
      expect(rename.fn).toHaveBeenCalledTimes(1)
    })

    it.each(FIELDS)('runs K in $name with editable: true', async ({ id }) => {
      await render(<Page />)
      const { fn } = register('K', { editable: true })
      await focus(id)

      await press({ ...K })

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'Mod+K', hotkey: 'Mod+K', init: () => modK() },
      { name: 'F2', hotkey: 'F2', init: () => ({ key: 'F2', code: 'F2' }) },
    ])(
      'blocks $name in an input with editable: false and runs it on a button',
      async ({ hotkey, init }) => {
        await render(<Page />)
        const { fn } = register(hotkey, { editable: false })
        await focus('input')

        const prevented = await press(init())
        expect(prevented).toBe(false)
        expect(fn).not.toHaveBeenCalled()
        await focus('button')
        await press(init())

        expect(fn).toHaveBeenCalledTimes(1)
      },
    )

    it.each([
      { name: 'a checkbox', id: 'checkbox' },
      { name: 'a range input', id: 'range' },
    ])('runs K with focus on $name', async ({ id }) => {
      await render(<Page />)
      const { fn } = register('K')
      await focus(id)

      await press({ ...K })

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each(FIELDS)('runs K registered on $name itself', async ({ id }) => {
      await render(<Page />)
      const { fn } = register('K', { target: byTestId(id) })
      await focus(id)

      await press({ ...K })

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('keeps K for an input in an open shadow root and runs it for a button in the root', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const input = createElement('input', shadow.shadowRoot as unknown as Element)
      const button = createElement('button', shadow.shadowRoot as unknown as Element)
      const { fn } = register('K')

      await act(async () => input.focus())
      expect(shadow.shadowRoot.activeElement).toBe(input)
      await press({ ...K })
      expect(fn).not.toHaveBeenCalled()
      await act(async () => button.focus())
      expect(shadow.shadowRoot.activeElement).toBe(button)
      await press({ ...K })

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('pressables', () => {
    const PRESSABLES = [
      { name: 'a button', id: 'button' },
      { name: 'a link', id: 'link' },
      { name: 'a checkbox', id: 'checkbox' },
      { name: 'an element with role button', id: 'role-button' },
      { name: 'a tab', id: 'tab' },
    ]
    const ACTIVATION = [
      { hotkey: 'Space', key: ' ', code: 'Space' },
      { hotkey: 'Enter', key: 'Enter', code: 'Enter' },
    ]

    it.each(
      PRESSABLES.flatMap((pressable) =>
        ACTIVATION.map((activation) => ({ ...pressable, ...activation })),
      ),
    )('keeps $hotkey for $name', async ({ id, hotkey, key, code }) => {
      await render(<Page />)
      const { fn } = register(hotkey)
      await focus(id)

      const prevented = await press({ key, code })

      expect(prevented).toBe(false)
      expect(fn).not.toHaveBeenCalled()
    })

    it.each(ACTIVATION)(
      'runs $hotkey with focus on an element that is not pressable',
      async ({ hotkey, key, code }) => {
        await render(<Page />)
        const { fn } = register(hotkey)
        await focus('plain')

        await press({ key, code })

        expect(fn).toHaveBeenCalledTimes(1)
      },
    )

    it('keeps Shift+Space for a button and runs Control+Enter and Alt+Space', async () => {
      await render(<Page />)
      const shift = register('Shift+Space')
      const control = register('Control+Enter')
      const alt = register('Alt+Space')
      await focus('button')

      await press({ key: ' ', code: 'Space', shiftKey: true })
      expect(shift.fn).not.toHaveBeenCalled()
      await press({ key: 'Enter', code: 'Enter', ctrlKey: true })
      await press({ key: ' ', code: 'Space', altKey: true })

      expect(control.fn).toHaveBeenCalledTimes(1)
      expect(alt.fn).toHaveBeenCalledTimes(1)
    })

    it('leaves the Enter activation of a button to the button', async () => {
      const { user } = await render(<Page />)
      const { fn } = register('Enter')
      const onClick = vi.fn()
      byTestId('button').addEventListener('click', onClick)
      await focus('button')
      expect(onClick).not.toHaveBeenCalled()

      await user.keyboard('{Enter}')

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(fn).not.toHaveBeenCalled()
    })

    it('leaves the Space activation of a checkbox to the checkbox', async () => {
      const { user } = await render(<Page />)
      const { fn } = register('Space')
      await focus('checkbox')
      expect(byTestId('checkbox')).not.toBeChecked()

      await user.keyboard(' ')

      expect(byTestId('checkbox')).toBeChecked()
      expect(fn).not.toHaveBeenCalled()
    })

    it('runs Space registered on the button itself', async () => {
      await render(<Page />)
      const { fn } = register('Space', { target: byTestId('button') })
      await focus('button')

      await press({ key: ' ', code: 'Space' })

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('composite widgets', () => {
    const ARROWS = [
      { name: 'an option of a listbox', id: 'option', hotkey: 'ArrowDown', key: 'ArrowDown' },
      { name: 'an option of a listbox', id: 'option', hotkey: 'Home', key: 'Home' },
      { name: 'a range input', id: 'range', hotkey: 'ArrowDown', key: 'ArrowDown' },
      { name: 'a range input', id: 'range', hotkey: 'Home', key: 'Home' },
      { name: 'a range input', id: 'range', hotkey: 'PageUp', key: 'PageUp' },
      { name: 'a radio input', id: 'radio', hotkey: 'ArrowRight', key: 'ArrowRight' },
      { name: 'a tab of a tablist', id: 'tab', hotkey: 'ArrowRight', key: 'ArrowRight' },
      { name: 'a tab of a tablist', id: 'tab', hotkey: 'End', key: 'End' },
      { name: 'an item of a menu', id: 'menuitem', hotkey: 'ArrowDown', key: 'ArrowDown' },
    ]

    it.each(ARROWS)('keeps $hotkey for $name', async ({ id, hotkey, key }) => {
      await render(<Page />)
      const { fn } = register(hotkey)
      await focus(id)

      const prevented = await press({ key, code: key })

      expect(prevented).toBe(false)
      expect(fn).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'a button', id: 'button' },
      { name: 'an element that is not a widget', id: 'plain' },
    ])('runs ArrowDown with focus on $name', async ({ id }) => {
      await render(<Page />)
      const { fn } = register('ArrowDown')
      await focus(id)

      await press({ key: 'ArrowDown', code: 'ArrowDown' })

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'an option of a listbox', id: 'option', runs: 0 },
      { name: 'an item of a menu', id: 'menuitem', runs: 0 },
      { name: 'a range input', id: 'range', runs: 1 },
      { name: 'a tab of a tablist', id: 'tab', runs: 1 },
    ])('runs the printable character A with focus on $name: $runs', async ({ id, runs }) => {
      await render(<Page />)
      const { fn } = register('A')
      await focus(id)

      await press({ key: 'a', code: 'KeyA' })

      expect(fn).toHaveBeenCalledTimes(runs)
    })

    it.each([
      { name: 'an option of a listbox', id: 'option' },
      { name: 'a range input', id: 'range' },
    ])('runs Mod+ArrowDown with focus on $name', async ({ id }) => {
      await render(<Page />)
      const { fn } = register('Mod+ArrowDown')
      await focus(id)

      await press({ key: 'ArrowDown', code: 'ArrowDown', ...mod() })

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'a listbox', targetId: 'listbox', focusId: 'option' },
      { name: 'a range input', targetId: 'range', focusId: 'range' },
    ])('runs ArrowDown registered on $name', async ({ targetId, focusId }) => {
      await render(<Page />)
      const { fn } = register('ArrowDown', { target: byTestId(targetId) })
      await focus(focusId)

      await press({ key: 'ArrowDown', code: 'ArrowDown' })

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('hamur Menu', () => {
    it('keeps the arrow keys and typeahead for an open menu, and moves the highlight as without the hotkeys', async () => {
      const { user } = await render(<WithMenu />)
      const arrow = register('ArrowDown')
      const letter = register('A')
      await waitFor(() => expect(byTestId('popup')).toBeVisible())
      await focus('menu-one')

      await user.keyboard('{ArrowDown}')

      await waitFor(() => expect(byTestId('menu-two')).toHaveAttribute('data-highlighted'))
      await user.keyboard('a')
      expect(arrow.fn).not.toHaveBeenCalled()
      expect(letter.fn).not.toHaveBeenCalled()
    })

    it('closes the menu on Escape without running a document Escape hotkey', async () => {
      const { user } = await render(<WithMenu />)
      const { fn } = register('Escape')
      await waitFor(() => expect(byTestId('popup')).toBeVisible())
      await focus('menu-one')

      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
      expect(fn).not.toHaveBeenCalled()
    })

    it('runs the arrow key with focus on the button outside the menu', async () => {
      await render(<WithMenu />)
      const { fn } = register('ArrowDown')
      await waitFor(() => expect(byTestId('popup')).toBeVisible())
      await focus('outside')

      await press({ key: 'ArrowDown', code: 'ArrowDown' })

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('control', () => {
    it.each([
      { apple: false, expected: 'Control+K' },
      { apple: true, expected: 'Meta+K' },
    ])('writes $expected for Mod+K when apple is $apple', ({ apple, expected }) => {
      platformState.apple = apple
      const element = createButton()

      register('Mod+K', { control: element })

      expect(element).toHaveAttribute('aria-keyshortcuts', expected)
    })

    it.each([
      { hotkey: 'Shift+Mod+P', expected: 'Control+Shift+P' },
      { hotkey: 'Meta+Alt+Control+Shift+K', expected: 'Control+Alt+Shift+Meta+K' },
      { hotkey: 'Mod+k', expected: 'Control+K' },
      { hotkey: 'Control+Space', expected: 'Control+Space' },
      { hotkey: 'Control+Plus', expected: 'Control+Plus' },
      { hotkey: '?', expected: '?' },
      { hotkey: 'Alt+ArrowUp Alt+K', expected: 'Alt+ArrowUp Alt+K' },
    ])('writes $expected for $hotkey', ({ hotkey, expected }) => {
      const element = createButton()

      register(hotkey, { control: element })

      expect(element).toHaveAttribute('aria-keyshortcuts', expected)
    })

    it('joins the registrations in registration order, without duplicates, and removes one at a time', () => {
      const element = createButton()

      const a = register('Mod+K', { control: element })
      const b = register('Alt+ArrowUp', { control: element })
      const c = register('Mod+K', { control: element })
      expect(element).toHaveAttribute('aria-keyshortcuts', 'Control+K Alt+ArrowUp')

      a.cleanup()
      expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Control+K')
      b.cleanup()
      expect(element).toHaveAttribute('aria-keyshortcuts', 'Control+K')
      c.cleanup()

      expect(element).not.toHaveAttribute('aria-keyshortcuts')
    })

    it('keeps the controls apart', () => {
      const first = createButton()
      const second = createButton()

      const a = register('Mod+K', { control: first })
      register('Mod+J', { control: second })
      a.cleanup()

      expect(first).not.toHaveAttribute('aria-keyshortcuts')
      expect(second).toHaveAttribute('aria-keyshortcuts', 'Control+J')
    })

    it('leaves a value the app wrote through the registration and its cleanup', () => {
      const element = createButton()
      element.setAttribute('aria-keyshortcuts', 'Alt+S')

      const { cleanup } = register('Mod+K', { control: element })
      expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+S')
      cleanup()

      expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+S')
    })

    it('leaves a value the app wrote after the registration through the cleanup', () => {
      const element = createButton()
      const { cleanup } = register('Mod+K', { control: element })
      expect(element).toHaveAttribute('aria-keyshortcuts', 'Control+K')

      element.setAttribute('aria-keyshortcuts', 'Alt+S')
      cleanup()

      expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+S')
    })

    it('writes no attribute without a control', async () => {
      await render(<Page />)

      register('Mod+K')

      expect(document.querySelectorAll('[aria-keyshortcuts]')).toHaveLength(0)
    })

    it('neither clicks nor focuses the control when the hotkey runs', async () => {
      await render(<Page />)
      const element = createButton()
      const onClick = vi.fn()
      element.addEventListener('click', onClick)
      register('Mod+K', { control: element })
      await focus('button')

      await press(modK())

      expect(onClick).not.toHaveBeenCalled()
      expect(activeElement()).toBe(byTestId('button'))
    })
  })

  describe('unavailable control', () => {
    const STATES = [
      { name: 'disabled', apply: (control: HTMLElement) => control.setAttribute('disabled', '') },
      {
        name: 'aria-disabled',
        apply: (control: HTMLElement) => control.setAttribute('aria-disabled', 'true'),
      },
      { name: 'hidden', apply: (control: HTMLElement) => control.setAttribute('hidden', '') },
      { name: 'inert', apply: (control: HTMLElement) => control.setAttribute('inert', '') },
      {
        name: 'aria-hidden',
        apply: (control: HTMLElement) => control.setAttribute('aria-hidden', 'true'),
      },
      {
        name: 'inside an element with hidden',
        apply: (control: HTMLElement) => control.parentElement?.setAttribute('hidden', ''),
      },
      {
        name: 'inside an element with inert',
        apply: (control: HTMLElement) => control.parentElement?.setAttribute('inert', ''),
      },
      {
        name: 'inside an element with aria-hidden',
        apply: (control: HTMLElement) => control.parentElement?.setAttribute('aria-hidden', 'true'),
      },
      { name: 'removed from the document', apply: (control: HTMLElement) => control.remove() },
      {
        name: 'inside an element removed from the document',
        apply: (control: HTMLElement) => control.parentElement?.remove(),
      },
    ]

    it.each(STATES)('does not run while the control is $name', async ({ apply }) => {
      const { control, fn } = setupControl()
      expect(await press(modK(), document.body)).toBe(true)
      expect(fn).toHaveBeenCalledTimes(1)

      apply(control)
      const prevented = await press(modK(), document.body)

      expect(prevented).toBe(false)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      {
        name: 'aria-disabled false',
        apply: (control: HTMLElement) => control.setAttribute('aria-disabled', 'false'),
      },
      {
        name: 'aria-hidden false',
        apply: (control: HTMLElement) => control.setAttribute('aria-hidden', 'false'),
      },
      {
        name: 'an unrelated attribute',
        apply: (control: HTMLElement) => control.setAttribute('data-hidden', 'true'),
      },
    ])('runs while the control has $name', async ({ apply }) => {
      const { control, fn } = setupControl()
      apply(control)

      await press(modK(), document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'disabled', attribute: 'disabled', value: '' },
      { name: 'aria-hidden', attribute: 'aria-hidden', value: 'true' },
      { name: 'inert', attribute: 'inert', value: '' },
    ])(
      'runs again when the control is no longer $name, and keeps the attribute meanwhile',
      async ({ attribute, value }) => {
        const { control, fn } = setupControl()
        control.setAttribute(attribute, value)

        await press(modK(), document.body)
        expect(fn).not.toHaveBeenCalled()
        expect(control).toHaveAttribute('aria-keyshortcuts', 'Control+K')
        control.removeAttribute(attribute)
        await press(modK(), document.body)

        expect(fn).toHaveBeenCalledTimes(1)
      },
    )

    it('runs for a control that is not connected yet once it is connected', async () => {
      const control = document.createElement('button')
      const { fn } = register('Mod+K', { control })
      await press(modK(), document.body)
      expect(fn).not.toHaveBeenCalled()

      document.body.append(control)
      onTestFinished(() => control.remove())
      await press(modK(), document.body)

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('modal', () => {
    it('blocks a hotkey whose control is on the page while a modal Dialog is open, and runs one whose control is in it', async () => {
      const { user } = await render(<WithModal />)
      const page = register('Mod+K', { control: byTestId('page-button') })
      const popup = register('Mod+J', { control: byTestId('in-dialog') })
      await waitFor(() => expect(byTestId('dialog')).toBeVisible())
      expect(isMarked(byTestId('page-button'))).toBe(true)
      expect(isMarked(byTestId('in-dialog'))).toBe(false)
      await focus('in-dialog')

      await press(modK())
      await press({ key: 'j', code: 'KeyJ', ...mod() })

      expect(page.fn).not.toHaveBeenCalled()
      expect(popup.fn).toHaveBeenCalledTimes(1)

      await user.click(byTestId('close'))
      await waitFor(() => expect(isMarked(byTestId('page-button'))).toBe(false))
      await press(modK(), document.body)

      expect(page.fn).toHaveBeenCalledTimes(1)
    })

    it('keeps running a hotkey of the page that has no control while a modal Dialog is open', async () => {
      await render(<WithModal />)
      const { fn } = register('Mod+K')
      await waitFor(() => expect(byTestId('dialog')).toBeVisible())
      await focus('in-dialog')

      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it.skipIf(isJSDOM)(
      'blocks a hotkey whose control is outside a dialog opened with showModal() and runs one whose control is in it',
      async () => {
        const outside = createElement('button')
        onTestFinished(() => outside.remove())
        const dialog = createElement('dialog')
        const inside = createElement('button', dialog)
        onTestFinished(() => dialog.remove())
        const page = register('Mod+K', { control: outside })
        const popup = register('Mod+J', { control: inside })
        await act(async () => dialog.showModal())
        expect(dialog.open).toBe(true)
        await act(async () => inside.focus())
        expect(inside).toHaveFocus()

        await press(modK())
        await press({ key: 'j', code: 'KeyJ', ...mod() })

        expect(page.fn).not.toHaveBeenCalled()
        expect(popup.fn).toHaveBeenCalledTimes(1)

        await act(async () => dialog.close())
        await press(modK(), document.body)

        expect(page.fn).toHaveBeenCalledTimes(1)
      },
    )
  })

  describe('shadow root', () => {
    it('runs a registration on an element in an open shadow root with focus on a button in it, and not with focus outside', async () => {
      await render(<Page />)
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const section = createElement('section', shadow.shadowRoot as unknown as Element)
      const inside = createElement('button', section)
      const { fn } = register('Mod+K', { target: section })

      await focus('button')
      await press(modK())
      expect(fn).not.toHaveBeenCalled()
      await act(async () => inside.focus())
      expect(shadow.shadowRoot.activeElement).toBe(inside)
      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('runs a document registration with focus in an open shadow root', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const inside = createElement('button', shadow.shadowRoot as unknown as Element)
      const { fn } = register('Mod+K')
      await act(async () => inside.focus())
      expect(shadow.shadowRoot.activeElement).toBe(inside)

      await press(modK())

      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('prefers a registration on an element in the root over the document one', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const section = createElement('section', shadow.shadowRoot as unknown as Element)
      const inside = createElement('button', section)
      const far = register('Mod+K')
      const near = register('Mod+K', { target: section })
      await act(async () => inside.focus())

      await press(modK())

      expect(near.fn).toHaveBeenCalledTimes(1)
      expect(far.fn).not.toHaveBeenCalled()
    })
  })
})
