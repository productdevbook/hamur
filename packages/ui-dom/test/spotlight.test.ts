import { describe, expect, it, vi } from 'vitest'
import * as dialog from '../src/dialog'
import * as dom from '../src/index'

const api = { ...dialog, ...dom } as Record<string, any>

const evaluate = (primitive: any) => primitive.definition.slots((definition: unknown) => definition)

describe('spotlightPrimitive without a DOM', () => {
  it('has no DOM globals', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('has the slots of Dialog and the options of Dialog with the Root options of row 4', () => {
    expect(api.spotlightPrimitive.name).toBe('spotlight')
    expect(Object.keys(evaluate(api.spotlightPrimitive)).toSorted()).toEqual(
      Object.keys(evaluate(api.dialogPrimitive)).toSorted(),
    )
    const options = Object.keys(api.spotlightPrimitive.options)
    expect(options).toEqual(expect.arrayContaining(Object.keys(api.dialogPrimitive.options)))
    expect(options).toEqual(
      expect.arrayContaining(['items', 'filter', 'value', 'limit', 'hotkey', 'loopFocus']),
    )
    expect(options).not.toContain('inline')
    expect(options).not.toContain('autoHighlight')
  })

  it('has the slots of Autocomplete on the command primitive, named autocomplete', () => {
    expect(api.spotlightCommandPrimitive.name).toBe('autocomplete')
    expect(Object.keys(evaluate(api.spotlightCommandPrimitive)).toSorted()).toEqual(
      Object.keys(evaluate(api.autocompletePrimitive)).toSorted(),
    )
    const slots = evaluate(api.spotlightCommandPrimitive)
    expect(Object.keys(slots.item.props)).toContain('closeOnClick')
    expect(slots.item.props.closeOnClick.default).toBe(true)
    expect(slots.status.props.delay.default).toBe(1000)
  })

  it('renders the parts of decision 88 row 4 with the tags of Dialog and Autocomplete', () => {
    expect(api.spotlightTags).toEqual({
      trigger: 'button',
      portal: 'div',
      backdrop: 'div',
      viewport: 'div',
      popup: 'div',
      title: 'h2',
      description: 'p',
      close: 'button',
    })
    expect(Object.keys(api.spotlightCommandTags).toSorted()).toEqual(
      [
        'input',
        'list',
        'group',
        'groupLabel',
        'item',
        'separator',
        'empty',
        'status',
        'hiddenInput',
      ].toSorted(),
    )
  })

  it('gives the command instance the forced options, the query and the Root options it takes', () => {
    const select = api.createSpotlightCommandOptions({})
    const options = { items: ['a'], limit: 3, modal: true, hotkey: 'Mod+K' }
    const first = select({ value: 'go' }, options)
    expect(first).toMatchObject({
      items: ['a'],
      limit: 3,
      value: 'go',
      inline: true,
      open: true,
      autoHighlight: 'always',
      keepHighlight: true,
      mode: 'list',
    })
    expect(first).not.toHaveProperty('modal')
    expect(first).not.toHaveProperty('hotkey')
    expect(select({ value: 'go' }, options)).toBe(first)
    expect(select({ value: 'got' }, options)).not.toBe(first)
  })

  it('names its handle Spotlight', () => {
    const handle = api.createSpotlightHandle()
    expect(handle).toBeInstanceOf(api.SpotlightHandle)
    expect(handle).toBeInstanceOf(api.DialogHandle)
    expect(handle.isOpen).toBe(false)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    handle.open(null)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('SpotlightHandle.open()')
    warn.mockRestore()
  })
})
