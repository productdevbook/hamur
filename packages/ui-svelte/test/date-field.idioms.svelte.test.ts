import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import SegmentFieldAuditFixture from './fixtures/SegmentFieldAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class InputRef {
  current: HTMLInputElement | null = null
}

const KINDS = [
  {
    kind: 'date',
    name: 'DateField',
    value: '2026-11-07',
    hidden: 'date',
    first: 'month',
    other: 'day',
  },
  {
    kind: 'time',
    name: 'TimeField',
    value: '14:30',
    hidden: 'time',
    first: 'hour',
    other: 'minute',
  },
  {
    kind: 'datetime',
    name: 'DateTimeField',
    value: '2026-11-07T14:30',
    hidden: 'datetime-local',
    first: 'month',
    other: 'day',
  },
  {
    kind: 'month',
    name: 'MonthField',
    value: '2026-11',
    hidden: 'month',
    first: 'month',
    other: 'year',
  },
  {
    kind: 'year',
    name: 'YearField',
    value: '2026',
    hidden: 'number',
    first: 'year',
    other: 'year',
  },
] as const

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state<Record<string, any>>({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(SegmentFieldAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    current,
    get,
    segments: () => [...container.querySelectorAll<HTMLInputElement>('input[data-type]')],
    segment: (type: string) =>
      container.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)!,
    hidden: () =>
      container.querySelector<HTMLInputElement>('input[aria-hidden="true"]:not([data-type])')!,
    valueText: () =>
      document.getElementById(get('root').getAttribute('aria-labelledby')!.split(' ')[1])!,
    async key(element: Element, key: string) {
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
  }
}

describe.each(KINDS)('$name: structure', ({ kind, hidden, value, first }) => {
  it('renders a named group of inputs, then the value text and the hidden input as siblings', async () => {
    const view = await render({ kind, root: { defaultValue: value, name: 'n' } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Audit')
    const [labelledBy, valueTextId] = root.getAttribute('aria-labelledby')!.split(' ')
    expect(labelledBy).toBe(root.id)
    expect(valueTextId).toBe(view.valueText().id)
    expect(view.valueText().textContent).not.toBe('')
    expect(root.nextElementSibling).toBe(view.valueText())
    expect(view.valueText().nextElementSibling).toBe(view.hidden())
    expect(view.hidden().type).toBe(hidden)
    expect(view.hidden().name).toBe('n')
    expect(view.hidden().value).not.toBe('')
    expect(view.hidden().getAttribute('aria-hidden')).toBe('true')
    expect(view.get('input').parentElement).toBe(root)
    expect(view.get('clear').parentElement).toBe(root)
    expect(view.get('clear').getAttribute('type')).toBe('button')
    expect(view.get('clear').getAttribute('tabindex')).toBe('-1')
  })

  it('renders each editable segment as a spinbutton input and each literal as a hidden span', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const segments = view.segments()
    expect(segments.length).toBeGreaterThan(0)
    for (const segment of segments) {
      expect(segment.getAttribute('role')).toBe('spinbutton')
      expect(segment.id).toBe(`${view.get('root').id}-${segment.dataset.type}`)
      expect(segment.getAttribute('aria-valuenow')).not.toBeNull()
    }
    expect(segments[0].dataset.type).toBe(first)
    for (const literal of view.container.querySelectorAll('span[data-type="literal"]')) {
      expect(literal.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('writes the state attributes on the Root and the Clear', async () => {
    const view = await render({ kind, root: { required: true, readOnly: true } })
    const root = view.get('root')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.hasAttribute('data-filled')).toBe(false)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(view.get('clear').hasAttribute('data-empty')).toBe(true)
    expect(view.segment(first).hasAttribute('data-placeholder')).toBe(true)
    expect(view.segment(first).hasAttribute('readonly')).toBe(true)
    const filled = await render({ kind, root: { defaultValue: value, disabled: true } })
    expect(filled.get('root').hasAttribute('data-filled')).toBe(true)
    expect(filled.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(filled.get('root').getAttribute('aria-disabled')).toBe('true')
    expect(filled.get('clear').hasAttribute('disabled')).toBe(true)
    expect(filled.hidden().disabled).toBe(true)
  })
})

describe.each(KINDS)('$name: editing', ({ kind, value, first }) => {
  it('steps a segment with the arrow keys and reports the value once, with its reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value }, onValueChange })
    const segment = view.segment(first)
    segment.focus()
    await view.key(segment, 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).not.toBe(value)
    expect(onValueChange.mock.calls[0][1].reason).toBe('step')
    expect(view.hidden().value).not.toBe('')
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
  })

  it('empties a segment with Backspace, which leaves the field without a complete value', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    const segment = view.segment(first)
    segment.focus()
    for (let key = 0; key < 6 && view.segment(first).value !== ''; key += 1) {
      await view.key(segment, 'Backspace')
    }
    expect(view.segment(first).value).toBe('')
    expect(view.get('root').hasAttribute('data-filled')).toBe(false)
    expect(view.hidden().value).toBe('')
  })

  it('clears the value with Clear and reports the reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value }, onValueChange })
    view.get('clear').click()
    await settle()
    expect(onValueChange).toHaveBeenCalledWith(null, expect.objectContaining({ reason: 'clear' }))
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
    expect(view.segment(first).value).toBe('')
  })

  it('does not clear while read-only', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      kind,
      root: { defaultValue: value, readOnly: true },
      onValueChange,
    })
    view.get('clear').click()
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
  })

  it('follows a controlled value, and shows it again when the parent keeps its own', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, controlled: true, value, onValueChange })
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    const segment = view.segment(first)
    const before = segment.value
    segment.focus()
    await view.key(segment, 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('value').textContent).toBe(onValueChange.mock.calls[0][0])
    expect(view.segment(first).value).not.toBe(before)
    const kept = await render({ kind, controlled: true, keep: true, value, onValueChange })
    const keptSegment = kept.segment(first)
    const keptBefore = keptSegment.value
    keptSegment.focus()
    await kept.key(keptSegment, 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(kept.segment(first).value).toBe(keptBefore)
  })

  it('does not apply a change the handler canceled', async () => {
    const view = await render({
      kind,
      root: { defaultValue: value },
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    const segment = view.segment(first)
    const before = segment.value
    segment.focus()
    await view.key(segment, 'ArrowUp')
    expect(view.segment(first).value).toBe(before)
    expect(view.hidden().value).not.toBe('')
  })

  it('does not step while disabled or read-only', async () => {
    for (const state of [{ disabled: true }, { readOnly: true }]) {
      const onValueChange = vi.fn()
      const view = await render({
        kind,
        root: { defaultValue: value, ...state },
        onValueChange,
      })
      const segment = view.segment(first)
      await view.key(segment, 'ArrowUp')
      expect(onValueChange).not.toHaveBeenCalled()
    }
  })
})

describe.each(KINDS)('$name: parts', ({ kind, value, first }) => {
  it('binds ref on the Root, the Input, a Segment and the Clear', async () => {
    const view = await render({ kind, snippet: true, root: { defaultValue: value } })
    expect(view.seen.refs.root).toBe(view.get('root'))
    expect(view.seen.refs.input).toBe(view.get('input'))
    expect(view.seen.refs.clear).toBe(view.get('clear'))
    expect(view.seen.refs.segment).toBe(view.get('segment'))
    expect(view.get('segment').tagName).toBe('INPUT')
    expect(view.get('segment').dataset.type).toBe(first)
  })

  it('passes the state to class and style functions', async () => {
    const view = await render({
      kind,
      root: {
        defaultValue: value,
        class: (state: any) => (state.filled ? 'filled' : 'empty'),
        style: (state: any) => ({ opacity: state.readOnly ? '0.5' : '1' }),
      },
      input: { class: (state: any) => `focused-${state.focused}` },
      clear: { class: (state: any) => `empty-${state.empty}` },
      segment: { class: (state: any) => `placeholder-${state.placeholder}` },
      snippet: true,
    })
    expect(view.get('root').className).toBe('filled')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('input').className).toBe('focused-false')
    expect(view.get('clear').className).toBe('empty-false')
    expect(view.get('segment').className).toBe('placeholder-false')
  })

  it.each(['root', 'input', 'segment', 'clear'])(
    'renders %s through a render snippet with its props and state',
    async (renderPart) => {
      const view = await render({ kind, snippet: true, renderPart, root: { defaultValue: value } })
      const part = view.get(renderPart)
      expect(part.tagName).toBe(
        { root: 'I', input: 'SECTION', segment: 'INPUT', clear: 'BUTTON' }[renderPart],
      )
      expect(part.getAttribute('data-rendered')).toMatch(
        /^[a-z]+-(true|false)$|^(true|false)-(true|false)$/,
      )
    },
  )

  it('renders the segments from a children snippet', async () => {
    const view = await render({ kind, snippet: true, root: { defaultValue: value } })
    expect(view.get('input').querySelectorAll('input[data-type]').length).toBeGreaterThan(0)
    expect(view.get('segment').dataset.type).toBe(first)
  })

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      kind,
      root: { 'data-extra': 'x', onclick, defaultValue: value },
      clear: { onClick },
    })
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    view.get('clear').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('keeps the author handlers of a Segment while it edits', async () => {
    const onkeydown = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({
      kind,
      snippet: true,
      segment: { onkeydown },
      root: { defaultValue: value },
      onValueChange,
    })
    const segment = view.get('segment')
    segment.focus()
    await view.key(segment, 'ArrowUp')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('throws a part rendered outside a Root, naming the Root it needs', async () => {
    for (const variant of ['orphan', 'orphan-clear', 'orphan-segment']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(SegmentFieldAuditFixture, { target: container, props: { kind, variant } }),
      ).toThrow(/RootContext is missing/)
      errors.splice(0)
    }
  })
})

describe.each(KINDS)('$name: development warnings', ({ kind }) => {
  it('warns once when the group has no accessible name', async () => {
    await render({ kind, named: false })
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('accessible name')
  })

  it('warns about a value without onValueChange for a month and a year only', async () => {
    const view = await render({ kind, root: { value: KINDS.find((k) => k.kind === kind)!.value } })
    expect(view.get('root')).toBeTruthy()
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    if (kind === 'month' || kind === 'year') {
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain('onValueChange')
    } else {
      expect(messages).toEqual([])
    }
  })
})

describe.each(KINDS)('$name: names and ids', ({ kind, value, hidden }) => {
  it('names the group by the author aria-labelledby, and the segments by it', async () => {
    const view = await render({
      kind,
      named: false,
      root: { 'aria-labelledby': 'external', defaultValue: value },
    })
    const root = view.get('root')
    expect(root.getAttribute('aria-labelledby')).toBe('external')
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(view.segments()[0].getAttribute('aria-labelledby')).toContain('external')
  })

  it('takes the author id and derives the segment and hidden input ids from it', async () => {
    const view = await render({ kind, root: { id: 'mine', defaultValue: value } })
    expect(view.get('root').id).toBe('mine')
    for (const segment of view.segments()) {
      expect(segment.id).toBe(`mine-${segment.dataset.type}`)
    }
    expect(view.hidden().id).toBe('mine-hidden-input')
    expect(view.hidden().type).toBe(hidden)
  })

  it('gives the hidden input to inputRef and releases it on unmount', async () => {
    const inputRef = new InputRef()
    const view = await render({ kind, root: { inputRef, defaultValue: value } })
    expect(inputRef.current).toBe(view.hidden())
    expect(view.get('root').hasAttribute('inputref')).toBe(false)
    unmount(apps.pop()!)
    expect(inputRef.current).toBeNull()
  })

  it('warns once when a value turns from uncontrolled to controlled', async () => {
    const view = await render({ kind, controlled: false, value, onValueChange: () => {} })
    expect(errors.splice(0)).toEqual([])
    view.current.controlled = true
    flushSync()
    await settle()
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('uncontrolled')
  })
})

describe.each(KINDS.filter(({ kind }) => kind !== 'year'))(
  '$name: text direction',
  ({ kind, value }) => {
    it.each([
      { direction: 'ltr', key: 'ArrowRight' },
      { direction: 'rtl', key: 'ArrowLeft' },
    ])('moves to the next segment with $key in $direction', async ({ direction, key }) => {
      const view = await render({ kind, direction, root: { defaultValue: value } })
      const segments = view.segments()
      segments[0].focus()
      await view.key(segments[0], key)
      expect(document.activeElement).toBe(segments[1])
    })
  },
)

describe.each(KINDS)('$name: in a Field and a Form', ({ kind, value, first }) => {
  it('is named by the Field label and described by its description, and takes the Field name', async () => {
    const view = await render({ kind, variant: 'field' })
    const root = view.get('root')
    const [labelId] = root.getAttribute('aria-labelledby')!.split(' ')
    expect(labelId).toBe(view.get('label').id)
    expect(view.segment(first).getAttribute('aria-labelledby')).toContain(view.get('label').id)
    expect(view.segment(first).getAttribute('aria-describedby')).toContain(
      view.get('description').id,
    )
    expect(root.hasAttribute('aria-describedby')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(view.hidden().name).toBe('d')
  })

  it('takes the Field disabled state', async () => {
    const view = await render({ kind, variant: 'field', field: { disabled: true } })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.hidden().disabled).toBe(true)
  })

  it('touches the Field when focus leaves the group, not when it moves inside it', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const segments = view.segments()
    segments[0].focus()
    await settle()
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    ;(segments[1] ?? view.get('clear')).focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(true)
    expect(view.get('root').hasAttribute('data-focused')).toBe(false)
  })

  it('sets filled and dirty on the Field when the value changes', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    expect(view.get('root').hasAttribute('data-dirty')).toBe(false)
    const segment = view.segment(first)
    segment.focus()
    await view.key(segment, 'ArrowUp')
    expect(view.get('root').hasAttribute('data-dirty')).toBe(true)
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
  })

  it('validates a required empty field on blur and marks the segments invalid', async () => {
    const view = await render({
      kind,
      variant: 'field',
      field: {
        validationMode: 'onBlur',
        validate: (current: unknown) => (current ? null : 'Pick one'),
      },
    })
    expect(view.get('root').hasAttribute('data-invalid')).toBe(false)
    view.segment(first).focus()
    await settle()
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-invalid')).toBe(true)
    expect(view.segment(first).getAttribute('aria-invalid')).toBe('true')
  })

  it('submits the value under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      kind,
      variant: 'form',
      root: { defaultValue: value },
      onFormSubmit,
    })
    view.get('submit').click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].d).toBe(value)
  })

  it('does not submit a required empty field and marks it invalid', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ kind, variant: 'form', root: { required: true }, onFormSubmit })
    view.get('submit').click()
    await settle()
    expect(onFormSubmit).not.toHaveBeenCalled()
    expect(view.get('root').hasAttribute('data-invalid')).toBe(true)
    expect(view.segment(first).getAttribute('aria-invalid')).toBe('true')
  })
})

describe.each(KINDS.filter(({ kind }) => kind === 'month' || kind === 'year'))(
  '$name: form reset',
  ({ kind, value, first }) => {
    it('restores the default value with the reason none', async () => {
      const onValueChange = vi.fn()
      const view = await render({
        kind,
        variant: 'form',
        root: { defaultValue: value },
        onValueChange,
      })
      const segment = view.segment(first)
      segment.focus()
      await view.key(segment, 'ArrowUp')
      expect(view.hidden().value).not.toBe(value)
      view.get('reset').click()
      await settle()
      expect(view.hidden().value).toBe(value)
      expect(onValueChange.mock.calls.at(-1)?.[1].reason).toBe('none')
    })
  },
)
