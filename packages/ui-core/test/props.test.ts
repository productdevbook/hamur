import { describe, expect, it } from 'vitest'
import {
  getButtonProps,
  getFocusableWhenDisabledProps,
  getStateAttributes,
  mergeProps,
  mergePropsN,
} from '../src'
import type { Props } from '../src'

/**
 * Pins the output of the per-item prop builders: which keys, in which order, with which values,
 * and what the handlers do. The builders run for every item of a popup, so they are written to
 * allocate little; these tests keep that from changing what they return.
 */

/** The keys in order, with handlers shown as `fn`. */
function shape(props: Props) {
  return Object.keys(props).map((key) => {
    const value = props[key]
    return `${key}: ${typeof value === 'function' ? 'fn' : JSON.stringify(value)}`
  })
}

class FakePointerEvent {
  type: string
  init: Record<string, unknown>
  constructor(type: string, init: Record<string, unknown>) {
    this.type = type
    this.init = init
  }
}

function fakeElement(tagName: string, attributes: Record<string, string> = {}, log: string[] = []) {
  return {
    tagName,
    href: attributes.href ?? '',
    getAttribute: (name: string) => attributes[name] ?? null,
    dispatchEvent: (event: FakePointerEvent) => {
      log.push(`dispatch ${event.type} detail=${event.init.detail} shift=${event.init.shiftKey}`)
      return true
    },
    ownerDocument: { defaultView: { PointerEvent: FakePointerEvent } },
  }
}

function fakeEvent(log: string[], init: Record<string, unknown> = {}) {
  const event: Record<string, any> = {
    key: undefined,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    defaultPrevented: false,
    ...init,
  }
  event.preventDefault = () => {
    log.push('preventDefault')
    event.defaultPrevented = true
  }
  return event
}

function recorder(log: string[], name: string, options: { prevent?: boolean } = {}) {
  return (event: any) => {
    log.push(`${name} preventable=${typeof event?.preventBaseUIHandler === 'function'}`)
    if (options.prevent) {
      event.preventBaseUIHandler()
    }
    return name
  }
}

describe('getStateAttributes', () => {
  it('maps booleans to empty attributes, other truthy values to strings, and skips falsy ones', () => {
    expect(
      getStateAttributes({
        open: true,
        disabled: false,
        side: 'bottom',
        index: 0,
        count: 3,
        highlightedItem: true,
        missing: undefined,
        none: null,
      }),
    ).toEqual({
      'data-open': '',
      'data-side': 'bottom',
      'data-count': '3',
      'data-highlighteditem': '',
    })
    expect(
      shape(getStateAttributes({ highlighted: true, disabled: true, selected: false })),
    ).toEqual(['data-highlighted: ""', 'data-disabled: ""'])
  })

  it('applies a custom mapping in state order, and skips a mapping that returns null', () => {
    const mapping = {
      checked: (value: boolean): Record<string, string> =>
        value ? { 'data-checked': '' } : { 'data-unchecked': '' },
      hidden: () => null,
    }
    expect(
      shape(
        getStateAttributes({ disabled: true, checked: false, hidden: true, open: true }, mapping),
      ),
    ).toEqual(['data-disabled: ""', 'data-unchecked: ""', 'data-open: ""'])
  })

  it('returns a new object every call', () => {
    const state = { open: true }
    const first = getStateAttributes(state)
    first['data-extra'] = ''
    expect(getStateAttributes(state)).toEqual({ 'data-open': '' })
  })
})

describe('mergeProps', () => {
  it('keeps the first position of a key and the rightmost value', () => {
    const merged = mergeProps(
      { 'data-highlighted': '', id: 'a', role: 'option' },
      { id: 'b', tabIndex: -1, className: 'ours', style: { color: 'red' } },
      { role: 'menuitem', className: 'theirs', style: { top: 1 }, 'aria-disabled': false },
    )
    expect(shape(merged)).toEqual([
      'data-highlighted: ""',
      'id: "b"',
      'role: "menuitem"',
      'tabIndex: -1',
      'className: "theirs ours"',
      'style: {"color":"red","top":1}',
      'aria-disabled: false',
    ])
  })

  it('chains handlers right to left and returns the rightmost result', () => {
    const log: string[] = []
    const merged = mergePropsN([
      { onClick: recorder(log, 'first') },
      { onClick: recorder(log, 'second') },
      { onClick: recorder(log, 'third') },
    ])
    expect(merged.onClick(fakeEvent(log))).toBe('third')
    expect(log).toEqual([
      'third preventable=true',
      'second preventable=true',
      'first preventable=true',
    ])
  })

  it('lets a handler prevent the ones to its left', () => {
    const log: string[] = []
    const merged = mergePropsN([
      { onClick: recorder(log, 'first') },
      { onClick: recorder(log, 'second', { prevent: true }) },
      { onClick: recorder(log, 'third') },
    ])
    merged.onClick(fakeEvent(log))
    expect(log).toEqual(['third preventable=true', 'second preventable=true'])
  })

  it('makes the event preventable for a handler of the first input', () => {
    const log: string[] = []
    const merged = mergeProps({ onKeyDown: recorder(log, 'only') }, { id: 'x' })
    expect(merged.onKeyDown(fakeEvent(log))).toBe('only')
    expect(log).toEqual(['only preventable=true'])
  })

  it('passes the props merged so far to a function input', () => {
    const merged = mergePropsN([
      { id: 'a' },
      (props) => ({ ...props, role: 'button' }),
      { tabIndex: 0 },
    ])
    expect(shape(merged)).toEqual(['id: "a"', 'role: "button"', 'tabIndex: 0'])
  })
})

describe('getFocusableWhenDisabledProps', () => {
  it.each([
    { name: 'native button', isNativeButton: true, disabled: false },
    { name: 'disabled native button', isNativeButton: true, disabled: true },
    {
      name: 'focusable disabled native button',
      isNativeButton: true,
      disabled: true,
      focusableWhenDisabled: true,
    },
    { name: 'disabled div', isNativeButton: false, disabled: true },
    {
      name: 'focusable disabled div',
      isNativeButton: false,
      disabled: true,
      focusableWhenDisabled: true,
    },
    {
      name: 'composite disabled div',
      isNativeButton: false,
      disabled: true,
      composite: true,
      focusableWhenDisabled: true,
    },
    {
      name: 'non-focusable composite native button',
      isNativeButton: true,
      disabled: true,
      composite: true,
      focusableWhenDisabled: false,
    },
    { name: 'custom tab index', isNativeButton: false, disabled: false, tabIndex: 3 },
  ])('returns the props of a $name', (options) => {
    const { name, ...params } = options
    expect({ name, shape: shape(getFocusableWhenDisabledProps(params)) }).toMatchSnapshot()
  })

  it.each([
    { name: 'blocks keys but Tab while disabled and focusable', disabled: true, focusable: true },
    { name: 'blocks nothing while enabled', disabled: false, focusable: true },
    { name: 'blocks nothing when not focusable', disabled: true, focusable: false },
  ])('$name', ({ disabled, focusable }) => {
    const log: string[] = []
    const { onKeyDown } = getFocusableWhenDisabledProps({
      disabled,
      focusableWhenDisabled: focusable,
      isNativeButton: false,
    })
    onKeyDown(fakeEvent(log, { key: 'Tab' }))
    log.push('|')
    onKeyDown(fakeEvent(log, { key: 'Enter' }))
    expect(log).toMatchSnapshot()
  })
})

/** The props merged before the button props, as an item passes them. */
const external = () => ({
  'data-highlighted': '',
  id: 'item-1',
  role: 'option',
  tabIndex: -1,
  onClick: undefined,
  onFocus: () => {},
  'aria-selected': true,
})

/** The handlers a press runs, in order. */
const press = (key: string): { handler: string; init?: Record<string, unknown> }[] => [
  { handler: 'onPointerDown' },
  { handler: 'onMouseDown' },
  { handler: 'onKeyDown', init: { key } },
  { handler: 'onKeyUp', init: { key } },
  { handler: 'onClick' },
]

describe('getButtonProps', () => {
  it.each([
    { name: 'native button', native: true, composite: false, disabled: false },
    { name: 'disabled native button', native: true, composite: false, disabled: true },
    { name: 'composite div item', native: false, composite: true, disabled: false },
    {
      name: 'disabled composite div item',
      native: false,
      composite: true,
      disabled: true,
      focusableWhenDisabled: true,
    },
    { name: 'composite native item', native: true, composite: true, disabled: false },
  ])('returns the props of a $name in order', (options) => {
    const { name, ...rest } = options
    const focusable = getFocusableWhenDisabledProps({
      disabled: rest.disabled,
      focusableWhenDisabled: rest.focusableWhenDisabled,
      composite: rest.composite,
      isNativeButton: rest.native,
    })
    expect({ name, shape: shape(getButtonProps(rest, focusable, external())) }).toMatchSnapshot()
  })

  it('defaults to an enabled native button without external props', () => {
    expect(shape(getButtonProps({}, {}))).toEqual([
      'onClick: fn',
      'onMouseDown: fn',
      'onKeyDown: fn',
      'onKeyUp: fn',
      'onPointerDown: fn',
      'type: "button"',
    ])
  })

  it('applies a function as the focusable props to the props merged so far', () => {
    const props = getButtonProps({ native: false }, ((merged: Props) => ({
      ...merged,
      seen: Object.keys(merged).join(','),
    })) as unknown as Props)
    expect(props.seen).toBe('onClick,onMouseDown,onKeyDown,onKeyUp,onPointerDown,role')
  })

  it.each([
    { name: 'native button, Enter', native: true, composite: false, disabled: false, key: 'Enter' },
    { name: 'native button, Space', native: true, composite: false, disabled: false, key: ' ' },
    { name: 'div button, Enter', native: false, composite: false, disabled: false, key: 'Enter' },
    { name: 'div button, Space', native: false, composite: false, disabled: false, key: ' ' },
    { name: 'composite div, Space', native: false, composite: true, disabled: false, key: ' ' },
    { name: 'composite div, Enter', native: false, composite: true, disabled: false, key: 'Enter' },
    { name: 'composite native, Space', native: true, composite: true, disabled: false, key: ' ' },
    { name: 'disabled div, Enter', native: false, composite: false, disabled: true, key: 'Enter' },
    {
      name: 'disabled focusable composite div, Space',
      native: false,
      composite: true,
      disabled: true,
      focusableWhenDisabled: true,
      key: ' ',
    },
  ])('runs the handlers of a $name press', (options) => {
    const { name, key, ...rest } = options
    const log: string[] = []
    const tag = rest.native ? 'BUTTON' : 'DIV'
    const element = fakeElement(tag, { role: rest.composite ? 'option' : 'button' }, log)
    const focusable = getFocusableWhenDisabledProps({
      disabled: rest.disabled,
      focusableWhenDisabled: rest.focusableWhenDisabled,
      composite: rest.composite,
      isNativeButton: rest.native,
    })
    const props = getButtonProps(rest, focusable, {
      onClick: recorder(log, 'external click'),
      onMouseDown: recorder(log, 'external mousedown'),
      onKeyDown: recorder(log, 'external keydown'),
      onKeyUp: recorder(log, 'external keyup'),
      onPointerDown: recorder(log, 'external pointerdown'),
    })
    for (const step of press(key)) {
      log.push(`> ${step.handler}`)
      const result = props[step.handler](
        fakeEvent(log, { target: element, currentTarget: element, ...step.init }),
      )
      log.push(`< ${String(result)}`)
    }
    expect({ name, log }).toMatchSnapshot()
  })

  it('lets an external key handler stop the button key handling', () => {
    const log: string[] = []
    const element = fakeElement('DIV', {}, log)
    const props = getButtonProps(
      { native: false },
      {},
      { onKeyDown: recorder(log, 'external keydown', { prevent: true }) },
    )
    props.onKeyDown(fakeEvent(log, { key: 'Enter', target: element, currentTarget: element }))
    expect(log).toEqual(['external keydown preventable=true'])
  })

  it('does not handle a key that comes from a child', () => {
    const log: string[] = []
    const element = fakeElement('DIV', {}, log)
    const child = fakeElement('SPAN', {}, log)
    const props = getButtonProps({ native: false }, {})
    props.onKeyDown(fakeEvent(log, { key: 'Enter', target: child, currentTarget: element }))
    props.onKeyUp(fakeEvent(log, { key: ' ', target: child, currentTarget: element }))
    expect(log).toEqual([])
  })

  it('makes the event preventable before its own handlers run', () => {
    const props = getButtonProps({ native: false }, {})
    const event = fakeEvent([], { key: 'a', target: null, currentTarget: fakeElement('DIV') })
    props.onKeyUp(event)
    expect(typeof event.preventBaseUIHandler).toBe('function')
  })

  it('leaves an argument that is not an event alone', () => {
    const log: string[] = []
    const props = getButtonProps({ native: false }, {}, { onPointerDown: recorder(log, 'down') })
    const value = { pointerType: 'mouse' }
    props.onPointerDown(value)
    expect(log).toEqual(['down preventable=false'])
    expect(Object.keys(value)).toEqual(['pointerType'])
  })
})
