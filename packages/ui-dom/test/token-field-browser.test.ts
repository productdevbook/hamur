import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { TokenFieldValue } from '@hamur/ui-core'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { mount } from './primitive/mount'

const text = (value: string) => ({ type: 'text' as const, text: value })
const ann = { type: 'token' as const, text: 'Ann' }
const bob = { type: 'token' as const, text: 'Bob' }

/** The first commit of a Root, which a renderer runs once its parts are bound. */
const commit = (instance: { api: unknown }) => (instance.api as { commit(): void }).commit()

describe.skipIf(typeof document === 'undefined')('Token Field in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tokenField: typeof import('../src/token-field')
  let browser: typeof import('vitest/browser')
  const unmounts: (() => void)[] = []
  const isChromium = () => /Chrome/.test(navigator.userAgent)
  beforeAll(async () => {
    k = await loadKernel()
    tokenField = await import('../src/token-field')
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
  })

  const keys = (value: string) => browser.userEvent.keyboard(value)
  const setup = async (defaultValue: TokenFieldValue, options: Record<string, unknown> = {}) => {
    const instance = k.kernel.createInstance(tokenField.tokenFieldPrimitive, {
      host: k.testHost.host(),
      options: { defaultValue, ...options },
    })
    const part = (slot: string, tag: string) => {
      const mounted = mount(instance as never, slot, { tag })
      unmounts.push(mounted.unmount)
      return mounted.element as HTMLElement
    }
    const input = part('input', 'div')
    input.setAttribute('aria-label', 'Message')
    input.style.width = '400px'
    const status = part('status', 'div')
    const tokenStatus = part('tokenStatus', 'div')
    commit(instance)
    await vi.waitFor(() => expect(input.isContentEditable).toBe(true))
    const value = () =>
      tokenField.getTokenFieldRootState(instance.state as never, instance.options as never).value
    input.focus()
    document.getSelection()!.collapse(input, input.childNodes.length)
    return { instance, input, status, tokenStatus, value }
  }
  const shown = (input: HTMLElement) => input.textContent!.replaceAll('\u200b', '')

  it('types before, between and after tokens', async () => {
    const { input, value } = await setup([ann, bob])
    await keys('c')
    await keys('{ArrowLeft}{ArrowLeft}')
    await keys('b')
    await keys('{ArrowLeft}{ArrowLeft}')
    await keys('a')
    expect(value()).toEqual([text('a'), ann, text('b'), bob, text('c')])
    expect(shown(input)).toBe('aAnnbBobc')
  })

  it('steps over each token with one press and says it', async () => {
    const { value, tokenStatus } = await setup([ann, bob])
    await keys('{ArrowLeft}')
    await vi.waitFor(() => expect(tokenStatus.textContent).toContain('Bob, token'))
    await keys('{ArrowLeft}')
    await vi.waitFor(() => expect(tokenStatus.textContent).toContain('Ann, token'))
    await keys('x')
    expect(value()).toEqual([text('x'), ann, bob])
    await keys('{ArrowRight}{ArrowRight}y')
    expect(value()).toEqual([text('x'), ann, bob, text('y')])
  })

  it('deletes a token with one press, backward and forward', async () => {
    const { input, value, status } = await setup([ann, bob])
    await keys('{Backspace}')
    expect(value()).toEqual([ann])
    expect(status.textContent).toBe('Bob removed')
    await keys('{ArrowLeft}{Delete}')
    expect(value()).toEqual([])
    expect(shown(input)).toBe('')
    await keys('ok')
    expect(value()).toEqual([text('ok')])
  })

  it('types over a selection that holds a token', async () => {
    const { value } = await setup([text('a'), ann, text('b')])
    await keys('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}')
    await keys('x')
    expect(value()).toEqual([text('ax')])
  })

  it('breaks lines and types on the new one', async () => {
    const { value } = await setup([ann], { multiline: true })
    await keys('{Enter}{Enter}')
    await keys('x')
    expect(value()).toEqual([ann, text('\n\nx')])
    await keys('{Backspace}{Backspace}')
    expect(value()).toEqual([ann, text('\n')])
  })

  it('undoes typing and a removed token, and redoes', async () => {
    const { input, value } = await setup([ann])
    await keys('ab')
    await keys('{ControlOrMeta>}z{/ControlOrMeta}')
    expect(value()).toEqual([ann])
    await keys('{Backspace}')
    expect(value()).toEqual([])
    await keys('{ControlOrMeta>}z{/ControlOrMeta}')
    expect(value()).toEqual([ann])
    expect(shown(input)).toBe('Ann')
    await keys('c')
    expect(value()).toEqual([ann, text('c')])
  })

  it('opens at a trigger, anchors to it and inserts a token at the caret', async () => {
    const { instance, input, value } = await setup([ann], { items: ['Alice', 'Bob'] })
    await keys(' @al')
    const state = instance.state as unknown as { open: boolean }
    expect(state.open).toBe(true)
    const aria = () =>
      tokenField.tokenFieldKind.aria(instance.state as never, instance.options as never)
    const box = input.getBoundingClientRect()
    const token = input.querySelector('[data-token]')!.getBoundingClientRect()
    const anchor = aria().createCaretAnchor!(input, 2).getBoundingClientRect()
    expect(anchor.left).toBeGreaterThan(token.right)
    expect(anchor.width).toBeLessThan(box.width / 4)
    aria().onItemPress!('Alice', new MouseEvent('click'))
    await keys('x')
    expect(value()).toEqual([
      ann,
      text(' '),
      { type: 'token', text: 'Alice', value: 'Alice' },
      text(' x'),
    ])
  })

  it('composes beside tokens and over a selected one', async ({ skip }) => {
    if (!isChromium()) skip()
    const { input, value } = await setup([ann, bob])
    const session = browser.cdp() as unknown as {
      send(method: string, params: object): Promise<void>
    }
    const compose = async (steps: string[], done: string) => {
      for (const step of steps) {
        await session.send('Input.imeSetComposition', {
          text: step,
          selectionStart: step.length,
          selectionEnd: step.length,
        })
      }
      await session.send('Input.insertText', { text: done })
    }
    await compose(['n', 'に', 'にほ'], '日本')
    await vi.waitFor(() => expect(value()).toEqual([ann, bob, text('日本')]))
    expect(shown(input)).toBe('AnnBob日本')
    await keys('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    await compose(['k', 'か'], 'か')
    await vi.waitFor(() => expect(value()).toEqual([ann, text('か'), bob, text('日本')]))
    await keys('{Shift>}{ArrowRight}{/Shift}')
    await compose(['s', 'さ'], 'さ')
    await vi.waitFor(() => expect(value()).toEqual([ann, text('かさ日本')]))
    await keys('x')
    expect(value()).toEqual([ann, text('かさx日本')])
  })
})
