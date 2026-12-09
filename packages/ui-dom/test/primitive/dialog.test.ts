// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadDialog() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { alertDialogPrimitive, dialogPrimitive } = await import('../../src/dialog')
  return { ...k, kernel, alertDialogPrimitive, dialogPrimitive }
}

describe('Dialog and AlertDialog through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadDialog>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadDialog()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const primitives = () => ({ dialog: s.dialogPrimitive, 'alert-dialog': s.alertDialogPrimitive })
  const create = (name: 'dialog' | 'alert-dialog', options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(primitives()[name], { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const trigger = (instance: ReturnType<typeof create>, id: string) =>
    render(instance, 'trigger', { tag: 'button', props: { id, key: id } }).element

  describe('id references', () => {
    it.each([
      { name: 'dialog' as const, role: 'dialog' },
      { name: 'alert-dialog' as const, role: 'alertdialog' },
    ])('labels the $name popup by its title and description', ({ name, role }) => {
      const instance = create(name)
      const button = trigger(instance, 'trigger')
      render(instance, 'portal')
      const popup = render(instance, 'popup', { props: { id: 'popup' } })
      render(instance, 'title', { tag: 'h2', props: { id: 'title' } })
      render(instance, 'description', { tag: 'p', props: { id: 'description' } })
      expect(button.hasAttribute('aria-controls')).toBe(false)
      button.click()
      expect(button.getAttribute('aria-controls')).toBe('popup')
      expect(popup.element.getAttribute('role')).toBe(role)
      expect(popup.element.getAttribute('aria-labelledby')).toBe('title')
      expect(popup.element.getAttribute('aria-describedby')).toBe('description')
    })
  })

  describe('asleep', () => {
    it.each([{ name: 'dialog' as const }, { name: 'alert-dialog' as const }])(
      'adds no document listener for 100 closed instances of $name, and the first press opens one',
      ({ name }) => {
        const added = vi.spyOn(document, 'addEventListener')
        const instances = Array.from({ length: 100 }, () => create(name))
        const buttons = instances.map((instance, index) => trigger(instance, `trigger-${index}`))
        for (const instance of instances) {
          render(instance, 'portal')
          render(instance, 'popup')
        }
        expect(added).toHaveBeenCalledTimes(0)
        expect(instances.some((instance) => instance.awake)).toBe(false)

        buttons[7].click()
        expect(instances[7].awake).toBe(true)
        expect(instances[7].state.open).toBe(true)
        expect(buttons[7].getAttribute('aria-expanded')).toBe('true')
        expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
      },
    )
  })
})
