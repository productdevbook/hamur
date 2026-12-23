// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { popoverPrimitive } = await import('../../src/popover')
  const { popconfirmPrimitive } = await import('../../src/popconfirm')
  const { getSpokenText } = await import('../../src/popups/triggerNote')
  // A browser keeps the module, and so the warnings it has logged, from one test to the next.
  ;(await import('@hamur/ui-utils/createLogOnce')).reset()
  return {
    ...k,
    kernel,
    popoverPrimitive,
    popconfirmPrimitive,
    getSpokenText,
  }
}

type Primitive = 'popoverPrimitive' | 'popconfirmPrimitive'

const TEXT = 'Charged on the first of each month.'
const frames = async () => {
  for (let i = 0; i < 3; i += 1) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })
  }
}
const regions = () => Array.from(document.querySelectorAll('[role="status"]'))
const press = (element: HTMLElement, detail = 1) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
const pointer = (type: string, pointerType: string) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  return event
}

describe('Popover with announce', () => {
  let s: Awaited<ReturnType<typeof load>>
  let warn: ReturnType<typeof vi.spyOn>
  const unmounts: (() => void)[] = []
  beforeEach(async () => {
    s = await load()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}, name: Primitive = 'popoverPrimitive') =>
    s.kernel.createInstance(s[name] as Awaited<ReturnType<typeof load>>['popoverPrimitive'], {
      host: s.testHost.host(),
      options,
    })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const addTrigger = (
    instance: ReturnType<typeof create>,
    id = 'trigger',
    props: Record<string, unknown> = {},
  ) => render(instance, 'trigger', { tag: 'button', props: { id, key: id, ...props } })
  const setup = (
    options: Record<string, unknown> = { announce: true },
    {
      content = TEXT,
      portal = false,
      trigger = {} as Record<string, unknown>,
      name = 'popoverPrimitive' as Primitive,
    } = {},
  ) => {
    const instance = create(options, name)
    const button = addTrigger(instance, 'trigger', trigger).element
    const root = portal ? render(instance, 'portal', { tag: 'div' }).element : document.body
    const positioner = render(instance, 'positioner', {
      tag: 'div',
      container: () => root,
    }).element
    const popup = render(instance, 'popup', {
      tag: 'div',
      props: { id: 'popup' },
      container: () => positioner,
    }).element
    popup.innerHTML = content
    return { instance, button, popup }
  }

  describe('attributes', () => {
    it('renders a dialog and no status region without it', async () => {
      const { button, popup } = setup({})
      expect(button.getAttribute('aria-haspopup')).toBe('dialog')
      expect(popup.getAttribute('role')).toBe('dialog')
      button.focus()
      press(button)
      await frames()
      expect(document.activeElement).toBe(popup)
      expect(regions()).toHaveLength(0)
    })

    it('renders a note its trigger expands and controls, with no aria-haspopup', () => {
      const { button, popup } = setup()
      expect(popup.getAttribute('role')).toBe('note')
      expect(button.hasAttribute('aria-haspopup')).toBe(false)
      expect(button.getAttribute('aria-expanded')).toBe('false')
      press(button)
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(button.getAttribute('aria-controls')).toBe('popup')
      expect(button.hasAttribute('aria-describedby')).toBe(false)
    })
  })

  describe('the status region', () => {
    it('is beside the trigger and empty before the first press', () => {
      const { button } = setup()
      const [region] = regions()
      expect(button.nextElementSibling).toBe(region)
      expect(region.getAttribute('aria-live')).toBe('polite')
      expect(region.getAttribute('aria-atomic')).toBe('true')
      expect(region.textContent).toBe('')
    })

    it.each([
      { name: 'in place', portal: false },
      { name: 'in a portal', portal: true },
    ])('holds the text of a popup $name while it is open, on every open', async ({ portal }) => {
      const { button } = setup(undefined, { portal })
      const [region] = regions()
      for (let i = 0; i < 2; i += 1) {
        press(button)
        await frames()
        expect(region.textContent).toBe(TEXT)
        press(button)
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(region.textContent).toBe('')
      }
    })

    it('stays empty when the popup closes before it is spoken', async () => {
      const { button } = setup()
      press(button)
      press(button)
      await frames()
      expect(regions()[0].textContent).toBe('')
    })

    it.each([
      { name: 'a mouse', type: 'mouse', detail: 1 },
      { name: 'a finger', type: 'touch', detail: 1 },
      { name: 'the keyboard', type: null, detail: 0 },
    ])('speaks a press by $name and leaves focus on the trigger', async ({ type, detail }) => {
      const { button } = setup()
      button.focus()
      if (type) button.dispatchEvent(pointer('pointerdown', type))
      press(button, detail)
      await frames()
      expect(regions()[0].textContent).toBe(TEXT)
      expect(document.activeElement).toBe(button)
    })

    it.each([
      { name: 'defaultOpen', options: { defaultOpen: true } },
      { name: 'an open set from outside', options: { open: true } },
    ])('stays empty with $name', async ({ options }) => {
      const { button } = setup({ announce: true, ...options })
      await frames()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(regions()[0].textContent).toBe('')
    })

    it('stays empty when a call opens the popup', async () => {
      const { instance, button } = setup()
      ;(instance.api as { setOpen(open: boolean): void }).setOpen(true)
      await frames()
      expect(instance.state.open).toBe(true)
      expect(button.isConnected).toBe(true)
      expect(regions()[0].textContent).toBe('')
    })

    it('stays empty on hover, and speaks the press that keeps the popup open', async () => {
      const { instance, button } = setup(undefined, { trigger: { openOnHover: true, delay: 0 } })
      button.dispatchEvent(pointer('pointerenter', 'mouse'))
      button.dispatchEvent(new MouseEvent('mouseenter'))
      button.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 10 }))
      await vi.waitFor(() => expect(instance.state.open).toBe(true))
      await frames()
      expect(regions()[0].textContent).toBe('')
      press(button)
      await frames()
      expect(instance.state.open).toBe(true)
      expect(regions()[0].textContent).toBe(TEXT)
    })

    it('is one per trigger, moves its text with the popup and leaves with its trigger', async () => {
      const { instance, button } = setup()
      const second = addTrigger(instance, 'second')
      expect(regions()).toHaveLength(2)
      const [first, other] = [button, second.element].map((each) => each.nextElementSibling!)
      press(button)
      await frames()
      expect(first.textContent).toBe(TEXT)
      press(second.element)
      await frames()
      expect(first.textContent).toBe('')
      expect(other.textContent).toBe(TEXT)
      second.unmount()
      expect(regions()).toEqual([first])
    })

    it('speaks text that arrives or changes while the popup is open, once', async () => {
      const { button, popup } = setup(undefined, { content: '' })
      const [region] = regions()
      const spoken: string[] = []
      const observer = new MutationObserver(() => spoken.push(region.textContent!))
      observer.observe(region, { childList: true })
      press(button)
      await frames()
      expect(spoken).toEqual([])
      popup.innerHTML = '<p>Loading</p>'
      popup.innerHTML = '<p>Monthly.</p>'
      await frames()
      popup.setAttribute('data-side', 'top')
      await frames()
      expect(spoken).toEqual(['Monthly.'])
      popup.querySelector('p')!.firstChild!.nodeValue = 'Yearly.'
      await frames()
      expect(spoken).toEqual(['Monthly.', 'Yearly.'])
      press(button)
      popup.textContent = 'Closed.'
      await frames()
      expect(region.textContent).toBe('')
      observer.disconnect()
    })

    it('stays empty when text changes in a popup no press opened', async () => {
      const { popup } = setup({ announce: true, defaultOpen: true })
      await frames()
      popup.textContent = 'Yearly.'
      await frames()
      expect(regions()[0].textContent).toBe('')
    })

    it('speaks a controlled open once the press that asked for it is accepted', async () => {
      const { instance, button } = setup({ announce: true, open: false })
      press(button)
      await frames()
      expect(regions()[0].textContent).toBe('')
      instance.update({ announce: true, open: true })
      await frames()
      expect(regions()[0].textContent).toBe(TEXT)
    })

    it('stays empty when a press asks to close a popup that stays open', async () => {
      const onOpenChange = vi.fn()
      const { instance, button } = setup({ announce: true, open: true, onOpenChange })
      press(button)
      await frames()
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
      expect(instance.state.open).toBe(true)
      expect(regions()[0].textContent).toBe('')
    })

    it('stays beside its trigger when the trigger moves or gets a new neighbor', async () => {
      const { button } = setup()
      const [region] = regions()
      const list = document.createElement('div')
      document.body.append(list)
      list.append(button)
      await frames()
      expect(button.nextElementSibling).toBe(region)
      list.append(document.createElement('i'), button)
      await frames()
      expect(button.nextElementSibling).toBe(region)
      button.after(document.createElement('i'))
      await frames()
      expect(button.nextElementSibling).toBe(region)
    })

    it('comes and goes with the prop', () => {
      const { instance } = setup({})
      expect(regions()).toHaveLength(0)
      instance.update({ announce: true })
      expect(regions()).toHaveLength(1)
      instance.update({ announce: false })
      expect(regions()).toHaveLength(0)
    })
  })

  describe('closing', () => {
    it.each([
      {
        name: 'Escape',
        close: (button: HTMLElement) =>
          button.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          ),
      },
      {
        name: 'a press outside',
        close: () => {
          for (const type of ['pointerdown', 'mousedown', 'mouseup']) {
            document.body.dispatchEvent(pointer(type, 'mouse'))
          }
          press(document.body)
        },
      },
      { name: 'a second press', close: (button: HTMLElement) => press(button) },
    ])('closes on $name with focus still on the trigger', async ({ close }) => {
      const { instance, button } = setup()
      button.focus()
      press(button)
      await frames()
      expect(instance.state.open).toBe(true)
      close(button)
      await frames()
      expect(instance.state.open).toBe(false)
      expect(document.activeElement).toBe(button)
      expect(regions()[0].textContent).toBe('')
    })
  })

  describe('warnings', () => {
    const warned = (part: string) =>
      warn.mock.calls.filter(([message]: unknown[]) => String(message).includes(part)).length

    it.each([
      { name: 'warns of a link inside', content: 'See <a href="#terms">the terms</a>.', count: 1 },
      { name: 'says nothing of text', content: 'See <b>the terms</b>.', count: 0 },
    ])('$name', async ({ content, count }) => {
      const { button } = setup(undefined, { content })
      press(button)
      await frames()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(warned('focusable element inside')).toBe(count)
    })

    it.each([
      { modal: true, count: 1 },
      { modal: 'trap-focus', count: 1 },
      { modal: false, count: 0 },
    ])('warns $count times with modal $modal', ({ modal, count }) => {
      setup({ announce: true, modal })
      expect(regions()).toHaveLength(1)
      expect(warned('both `announce` and `modal`')).toBe(count)
    })
  })

  describe('getSpokenText', () => {
    it.each([
      { name: 'collapses whitespace', html: '  Two \n  words ', text: 'Two words' },
      { name: 'parts blocks', html: '<h2>Billing</h2><p>Monthly.</p>', text: 'Billing Monthly.' },
      { name: 'parts lines', html: 'One<br>two', text: 'One two' },
      { name: 'keeps an inline element in its word', html: 'un<em>paid</em>.', text: 'unpaid.' },
      {
        name: 'leaves out what is hidden',
        html: 'Paid<svg aria-hidden="true"><text>x</text></svg><span style="display:none">no</span>',
        text: 'Paid',
      },
      {
        name: 'leaves out an inert copy',
        html: '<div inert>Old note.</div><div>New note.</div>',
        text: 'New note.',
      },
      {
        name: 'leaves out what is invisible, not what is visible inside it',
        html: 'Paid <span style="visibility:hidden">no <b style="visibility:visible">monthly</b></span>',
        text: 'Paid monthly',
      },
    ])('$name', ({ html, text }) => {
      const element = document.createElement('div')
      element.innerHTML = html
      document.body.append(element)
      expect(s.getSpokenText(element)).toBe(text)
    })
  })

  describe('Popconfirm', () => {
    it('has no such prop, and does nothing with it', async () => {
      expect(s.popconfirmPrimitive.options.announce.internal).toBe(true)
      const { button, popup } = setup({ announce: true }, { name: 'popconfirmPrimitive' })
      expect(button.getAttribute('aria-haspopup')).toBe('dialog')
      expect(popup.getAttribute('role')).toBe('alertdialog')
      button.focus()
      press(button)
      await frames()
      expect(document.activeElement).toBe(popup)
      expect(regions()).toHaveLength(0)
    })
  })
})
