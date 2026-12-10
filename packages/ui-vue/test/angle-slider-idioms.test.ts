import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AngleSlider } from '../src/angle-slider'
import { Field } from '../src/field'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const inputOf = (container: Element) => container.querySelector('input[type="range"]')!
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  element.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const angleSlider = (
  rootProps: Record<string, unknown> = {},
  thumbProps: Record<string, unknown> = {},
) =>
  h(AngleSlider.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(AngleSlider.Label, { 'data-testid': 'label' }, () => 'Rotation'),
    h(AngleSlider.Control, { 'data-testid': 'control' }, () => [
      h(AngleSlider.Indicator, { 'data-testid': 'indicator' }),
      ...[0, 90, 180].map((value) =>
        h(AngleSlider.Marker, { key: value, value, 'data-testid': `marker-${value}` }),
      ),
      h(AngleSlider.Thumb, { 'data-testid': 'thumb', ...thumbProps }),
    ]),
    h(AngleSlider.Value, { 'data-testid': 'value' }),
  ])

const rect = (control: HTMLElement, size = 100) => {
  control.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: size,
      bottom: size,
      width: size,
      height: size,
      x: 0,
      y: 0,
      toJSON() {},
    }) as DOMRect
}
const edge = (degrees: number) => {
  const radians = (degrees * Math.PI) / 180
  return [500 + 500 * Math.sin(radians), 500 - 500 * Math.cos(radians)] as const
}
const pointer = (target: EventTarget, type: string, x: number, y: number, buttons = 1) =>
  target.dispatchEvent(
    new MouseEvent(type, {
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
      bubbles: true,
      cancelable: true,
    }),
  )

const render = () => h('div', [angleSlider({ defaultValue: 90, name: 'angle' })])

describe('AngleSlider: the idioms of the AngleSlider before the primitive', () => {
  it('renders the group, its parts and the nested range input at the value', async () => {
    const container = mount(() => angleSlider({ defaultValue: 90, name: 'angle' }))
    await settle()
    const root = byId(container, 'root')
    const label = byId(container, 'label')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
    expect(label.tagName).toBe('DIV')
    expect(label.id).toBe(`${root.id}-label`)
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    const control = byId(container, 'control')
    expect(control.tagName).toBe('DIV')
    expect(control.style.position).toBe('relative')
    expect(control.style.touchAction).toBe('none')
    const indicator = byId(container, 'indicator')
    expect(indicator.style.position).toBe('absolute')
    expect(indicator.style.rotate).toBe('90deg')
    expect(indicator.style.pointerEvents).toBe('none')
    const thumb = byId(container, 'thumb')
    expect(thumb.tagName).toBe('DIV')
    expect(thumb.style.position).toBe('absolute')
    expect(thumb.style.left).toBe('100%')
    expect(thumb.style.top).toBe('50%')
    const input = inputOf(thumb) as HTMLInputElement
    expect(input.parentElement).toBe(thumb)
    expect(input.min).toBe('0')
    expect(input.max).toBe('359')
    expect(input.step).toBe('1')
    expect(input.value).toBe('90')
    expect(input.getAttribute('aria-valuenow')).toBe('90')
    expect(input.getAttribute('aria-valuetext')).toBe('90 degrees')
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.name).toBe('angle')
    expect(input.style.width).toBe('100%')
    expect(input.style.height).toBe('100%')
    const value = byId(container, 'value')
    expect(value.tagName).toBe('OUTPUT')
    expect(value.textContent).toBe('90°')
    expect(value.getAttribute('aria-live')).toBe('off')
    expect(value.getAttribute('for')).toBe(input.id)
    expect(input.id).not.toBe('')
  })

  it('marks the markers at and below the value', async () => {
    const container = mount(() => angleSlider({ defaultValue: 90 }))
    await settle()
    const at = byId(container, 'marker-90')
    expect(at.getAttribute('aria-hidden')).toBe('true')
    expect(at.hasAttribute('data-active')).toBe(true)
    expect(at.hasAttribute('data-filled')).toBe(true)
    expect(at.style.getPropertyValue('--angle-slider-marker-angle')).toBe('90deg')
    expect(byId(container, 'marker-0').hasAttribute('data-active')).toBe(false)
    expect(byId(container, 'marker-0').hasAttribute('data-filled')).toBe(true)
    expect(byId(container, 'marker-180').hasAttribute('data-filled')).toBe(false)
  })

  it('moves by key with valueChange, update:value and valueCommitted, wrapping at a turn', async () => {
    const changes: [number, string][] = []
    const updates: number[] = []
    const commits: [number, string][] = []
    const container = mount(() =>
      angleSlider({
        defaultValue: 90,
        onValueChange: (value: number, details: { reason: string }) =>
          changes.push([value, details.reason]),
        'onUpdate:value': (value: number) => updates.push(value),
        onValueCommitted: (value: number, details: { reason: string }) =>
          commits.push([value, details.reason]),
      }),
    )
    await settle()
    const input = inputOf(container) as HTMLInputElement
    await key(input, 'ArrowRight')
    expect(input.value).toBe('91')
    await key(input, 'ArrowLeft')
    await key(input, 'ArrowLeft')
    expect(input.value).toBe('89')
    await key(input, 'ArrowRight', { shiftKey: true })
    expect(input.value).toBe('104')
    await key(input, 'PageUp')
    expect(input.value).toBe('119')
    await key(input, 'PageDown')
    await key(input, 'Home')
    expect(input.value).toBe('0')
    await key(input, 'ArrowLeft')
    expect(input.value).toBe('359')
    await key(input, 'End')
    expect(input.value).toBe('359')
    await key(input, 'Home')
    await key(input, 'End')
    expect(input.value).toBe('359')
    expect(changes.slice(0, 3)).toEqual([
      [91, 'keyboard'],
      [90, 'keyboard'],
      [89, 'keyboard'],
    ])
    expect(updates.slice(0, 3)).toEqual([91, 90, 89])
    expect(commits.slice(0, 3)).toEqual([
      [91, 'keyboard'],
      [90, 'keyboard'],
      [89, 'keyboard'],
    ])
    expect(byId(container, 'value').textContent).toBe('359°')
    expect(byId(container, 'root').style.getPropertyValue('--angle-slider-angle')).toBe('359deg')
  })

  it('does not handle a key it has no step for, and leaves a prevented one alone', async () => {
    const container = mount(() => angleSlider({ defaultValue: 90 }))
    await settle()
    const input = inputOf(container) as HTMLInputElement
    const other = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    input.dispatchEvent(other)
    expect(other.defaultPrevented).toBe(false)
    const handled = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(handled)
    expect(handled.defaultPrevented).toBe(true)
    await settle()
    expect(input.value).toBe('91')
  })

  it('normalizes the value into a turn and to the step, and takes a step and largeStep', async () => {
    const container = mount(() => [
      angleSlider({ defaultValue: 450 }),
      h('hr'),
      angleSlider({ defaultValue: -90, step: 15, largeStep: 45 }),
    ])
    await settle()
    const [first, second] = [
      ...container.querySelectorAll('input[type="range"]'),
    ] as HTMLInputElement[]
    expect(first.value).toBe('90')
    expect(second.value).toBe('270')
    expect(second.max).toBe('345')
    expect(second.step).toBe('15')
    await key(second, 'PageUp')
    expect(second.value).toBe('315')
    await key(second, 'ArrowRight')
    expect(second.value).toBe('330')
  })

  it('holds a controlled value and follows its parent', async () => {
    const value = ref(90)
    const changes: number[] = []
    const container = mount(() =>
      angleSlider({
        value: value.value,
        onValueChange: (next: number) => changes.push(next),
      }),
    )
    await settle()
    const input = inputOf(container) as HTMLInputElement
    await key(input, 'ArrowRight')
    expect(changes).toEqual([91])
    expect(input.value).toBe('90')
    expect(byId(container, 'value').textContent).toBe('90°')
    value.value = 180
    await settle()
    expect(input.value).toBe('180')
    expect(byId(container, 'value').textContent).toBe('180°')
    expect(byId(container, 'indicator').style.rotate).toBe('180deg')
  })

  it('honors a canceled change', async () => {
    const container = mount(() =>
      angleSlider({
        defaultValue: 90,
        onValueChange: (_: number, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    const input = inputOf(container) as HTMLInputElement
    await key(input, 'ArrowRight')
    expect(input.value).toBe('90')
    expect(byId(container, 'value').textContent).toBe('90°')
  })

  it('takes a change of the range input as input-change and commits it', async () => {
    const changes: [number, string][] = []
    const commits: [number, string][] = []
    const container = mount(() =>
      angleSlider({
        defaultValue: 90,
        onValueChange: (value: number, details: { reason: string }) =>
          changes.push([value, details.reason]),
        onValueCommitted: (value: number, details: { reason: string }) =>
          commits.push([value, details.reason]),
      }),
    )
    await settle()
    const input = inputOf(container) as HTMLInputElement
    input.value = '45'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(changes).toEqual([[45, 'input-change']])
    expect(commits).toEqual([[45, 'input-change']])
    expect(byId(container, 'value').textContent).toBe('45°')
  })

  it('is disabled for every part and its input', async () => {
    const container = mount(() => angleSlider({ defaultValue: 90, disabled: true }))
    await settle()
    for (const id of ['root', 'label', 'control', 'indicator', 'thumb', 'value', 'marker-90']) {
      expect(byId(container, id).hasAttribute('data-disabled')).toBe(true)
    }
    const input = inputOf(container) as HTMLInputElement
    expect(input.disabled).toBe(true)
  })

  it('gives the Thumb attributes for the input: names, text, tab index, refs and handlers', async () => {
    const element = ref<HTMLInputElement | null>(null)
    const keys: string[] = []
    const focused = vi.fn()
    const blurred = vi.fn()
    const container = mount(() =>
      h(AngleSlider.Root, { defaultValue: 30 }, () =>
        h(AngleSlider.Control, null, () =>
          h(AngleSlider.Thumb, {
            'data-testid': 'thumb',
            'aria-label': 'Angle',
            'aria-describedby': 'help',
            'aria-valuetext': 'thirty',
            tabIndex: 3,
            inputRef: (input: HTMLInputElement | null) => (element.value = input),
            onKeydown: (event: KeyboardEvent) => keys.push(event.key),
            onFocus: focused,
            onBlur: blurred,
          }),
        ),
      ),
    )
    await settle()
    const thumb = byId(container, 'thumb')
    const input = inputOf(container) as HTMLInputElement
    expect(element.value).toBe(input)
    expect(input.getAttribute('aria-label')).toBe('Angle')
    expect(input.hasAttribute('aria-labelledby')).toBe(false)
    expect(input.getAttribute('aria-describedby')).toBe('help')
    expect(input.getAttribute('aria-valuetext')).toBe('thirty')
    expect(input.getAttribute('tabindex')).toBe('3')
    for (const name of ['aria-label', 'aria-describedby', 'aria-valuetext', 'tabindex']) {
      expect(thumb.hasAttribute(name)).toBe(false)
    }
    input.focus()
    await settle()
    expect(focused).toHaveBeenCalledTimes(1)
    input.blur()
    await settle()
    expect(blurred).toHaveBeenCalledTimes(1)
    await key(input, 'a')
    expect(keys).toEqual(['a'])
  })

  it('takes getAriaValueText and an inputRef object', async () => {
    const holder = { current: null as HTMLInputElement | null }
    const container = mount(() =>
      h(AngleSlider.Root, { defaultValue: 90 }, () =>
        h(AngleSlider.Control, null, () =>
          h(AngleSlider.Thumb, {
            'aria-label': 'Angle',
            inputRef: holder,
            getAriaValueText: (formatted: string, value: number) => `${formatted} / ${value}`,
          }),
        ),
      ),
    )
    await settle()
    const input = inputOf(container) as HTMLInputElement
    expect(holder.current).toBe(input)
    expect(input.getAttribute('aria-valuetext')).toBe('90° / 90')
    await key(input, 'ArrowRight')
    expect(input.getAttribute('aria-valuetext')).toBe('91° / 91')
  })

  it('formats the value with format and locale, and gives the Value slot the arguments', async () => {
    const container = mount(() =>
      h(
        AngleSlider.Root,
        { defaultValue: 90, locale: 'de-DE', format: { minimumFractionDigits: 1 } },
        () => [
          h(AngleSlider.Value, { 'data-testid': 'plain' }),
          h(
            AngleSlider.Value,
            { 'data-testid': 'slot' },
            (formatted: string, value: number) => `${formatted}|${value}`,
          ),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'plain').textContent).toBe('90,0°')
    expect(byId(container, 'slot').textContent).toBe('90,0°|90')
  })

  it('names the input from a Field label, describes it and touches, dirties and focuses the Field', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'angle' }, () => [
        h(Field.Label, { 'data-testid': 'field-label' }, () => 'Angle'),
        angleSlider({ defaultValue: 10 }),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Pick one'),
      ]),
    )
    await settle()
    const field = byId(container, 'field')
    const input = inputOf(container) as HTMLInputElement
    expect(input.getAttribute('aria-labelledby')).toBe(byId(container, 'field-label').id)
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(
      byId(container, 'field-label').id,
    )
    expect(input.getAttribute('aria-describedby')).toContain(byId(container, 'description').id)
    expect(input.name).toBe('angle')
    input.focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await key(input, 'ArrowRight')
    expect(field.hasAttribute('data-dirty')).toBe(true)
    input.blur()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(false)
    expect(field.hasAttribute('data-touched')).toBe(true)
  })

  it('focuses the input from a press on the Label and ignores the Label id', async () => {
    const container = mount(() =>
      h(AngleSlider.Root, { defaultValue: 0, 'data-testid': 'root' }, () => [
        h(AngleSlider.Label, { id: 'mine', 'data-testid': 'label' }, () => 'Rotation'),
        h(AngleSlider.Control, null, () => h(AngleSlider.Thumb)),
      ]),
    )
    await settle()
    const label = byId(container, 'label')
    expect(label.id).toBe(`${byId(container, 'root').id}-label`)
    const input = inputOf(container) as HTMLInputElement
    expect(document.activeElement).not.toBe(input)
    label.click()
    await settle()
    expect(document.activeElement).toBe(input)
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true })
    label.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
  })

  it('follows a press and a drag of the Control around its center', async () => {
    const changes: [number, string][] = []
    const commits: [number, string][] = []
    const container = mount(() =>
      angleSlider({
        defaultValue: 0,
        onValueChange: (value: number, details: { reason: string }) =>
          changes.push([value, details.reason]),
        onValueCommitted: (value: number, details: { reason: string }) =>
          commits.push([value, details.reason]),
      }),
    )
    await settle()
    const control = byId(container, 'control')
    rect(control)
    const root = byId(container, 'root')
    pointer(control, 'pointerdown', 100, 50)
    await settle()
    expect(changes).toEqual([[90, 'track-press']])
    expect(root.hasAttribute('data-dragging')).toBe(true)
    expect(document.activeElement).toBe(inputOf(container))
    pointer(document, 'pointermove', 50, 100)
    await settle()
    expect(changes.at(-1)).toEqual([180, 'drag'])
    expect(byId(container, 'value').textContent).toBe('180°')
    pointer(document, 'pointerup', 50, 100, 0)
    await settle()
    expect(root.hasAttribute('data-dragging')).toBe(false)
    expect(commits.at(-1)?.[0]).toBe(180)
  })

  it('ignores a press while disabled', async () => {
    const changes: number[] = []
    const container = mount(() =>
      angleSlider({
        defaultValue: 0,
        disabled: true,
        onValueChange: (v: number) => changes.push(v),
      }),
    )
    await settle()
    const control = byId(container, 'control')
    rect(control)
    pointer(control, 'pointerdown', 100, 50)
    await settle()
    expect(changes).toEqual([])
    expect(byId(container, 'root').hasAttribute('data-dragging')).toBe(false)
  })

  it('keeps the offset of a press on the Thumb so that it does not jump', async () => {
    const changes: number[] = []
    const container = mount(() =>
      angleSlider({ defaultValue: 90, onValueChange: (v: number) => changes.push(v) }),
    )
    await settle()
    const control = byId(container, 'control')
    rect(control, 1000)
    // Vue skips a listener attached in the same millisecond that an inner listener saw the event.
    await new Promise((resolve) => setTimeout(resolve, 5))
    // 10 degrees clockwise of the thumb: a press there starts at the value, and moving it a
    // further 10 degrees clockwise gives 100.
    const [x, y] = edge(100)
    pointer(byId(container, 'thumb'), 'pointerdown', x, y)
    await settle()
    expect(changes).toEqual([])
    const [mx, my] = edge(110)
    pointer(document, 'pointermove', mx, my)
    await settle()
    expect(changes.at(-1)).toBe(100)
    pointer(document, 'pointerup', mx, my, 0)
    await settle()
  })

  it('takes class, style and render like any part', async () => {
    const container = mount(() =>
      h(
        AngleSlider.Root,
        {
          defaultValue: 90,
          'data-testid': 'root',
          className: ({ value }: { value: number }) => `at-${value}`,
        },
        () => [
          h(AngleSlider.Control, { 'data-testid': 'control', style: { opacity: '0.5' } }, () =>
            h(AngleSlider.Thumb, {
              'data-testid': 'thumb',
              render: (props: Record<string, unknown>, state: { value: number }) =>
                h('span', { ...props, 'data-rendered': String(state.value) }),
            }),
          ),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'root').className).toContain('at-90')
    expect(byId(container, 'control').style.opacity).toBe('0.5')
    expect(byId(container, 'control').style.position).toBe('relative')
    const thumb = byId(container, 'thumb')
    expect(thumb.tagName).toBe('SPAN')
    expect(thumb.getAttribute('data-rendered')).toBe('90')
    expect(inputOf(container).parentElement).toBe(thumb)
  })

  it('exposes the root element as $el', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() => angleSlider({ ref: root }))
    await settle()
    expect(root.value?.$el).toBe(byId(container, 'root'))
  })

  it('throws for a part outside a Root', () => {
    const app = createApp({ render: () => h(AngleSlider.Control) })
    const container = document.createElement('div')
    const error = vi.fn()
    app.config.errorHandler = error
    app.config.warnHandler = () => {}
    app.mount(container)
    app.unmount()
    expect(String(error.mock.calls[0]?.[0])).toContain('AngleSliderRootContext is missing')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="group"')
    expect(html).toContain('--angle-slider-angle:90deg')
    expect(html).toContain('type="range"')
    expect(html).toContain('aria-valuetext="90 degrees"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    const input = inputOf(container) as HTMLInputElement
    expect(byId(container, 'label').id).toBe(`${byId(container, 'root').id}-label`)
    await key(input, 'ArrowRight')
    expect(input.value).toBe('91')
    expect(byId(container, 'value').textContent).toBe('91°')
  })
})
