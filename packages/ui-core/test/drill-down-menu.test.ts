import { describe, expect, it } from 'vitest'
import {
  DRILL_DOWN_MENU_NESTED_WARNING,
  DRILL_DOWN_MENU_ROOTS_WARNING,
  getDrillDownMenuActive,
  getDrillDownMenuBackWarning,
  getDrillDownMenuDirection,
  getDrillDownMenuDuplicateWarning,
  getDrillDownMenuKeyAction,
  getDrillDownMenuLabels,
  getDrillDownMenuLeft,
  getDrillDownMenuPathWarning,
  getDrillDownMenuPosition,
  getDrillDownMenuRepeatWarning,
  getDrillDownMenuTriggerWarning,
  getDrillDownMenuWarnings,
  isSameDrillDownMenuPath,
  popDrillDownMenuPath,
  pushDrillDownMenuPath,
  truncateDrillDownMenuPath,
} from '../src/drill-down-menu'
import type { DrillDownMenuKeyInput } from '../src/drill-down-menu'

describe('the path', () => {
  it.each([
    { path: [], from: undefined, value: 'men', expected: ['men'] },
    { path: ['men'], from: 'men', value: 'shoes', expected: ['men', 'shoes'] },
    { path: ['men', 'shoes'], from: 'men', value: 'coats', expected: ['men', 'coats'] },
    { path: ['men', 'shoes'], from: undefined, value: 'women', expected: ['women'] },
    { path: ['men', 'shoes'], from: 'shoes', value: 'men', expected: ['men'] },
    { path: ['men'], from: 'unknown', value: 'shoes', expected: ['shoes'] },
    {
      path: ['men', 'sale', 'men'],
      from: 'men',
      value: 'shoes',
      expected: ['men', 'sale', 'men', 'shoes'],
    },
  ])('opens $value from $from in $path', ({ path, from, value, expected }) => {
    expect(pushDrillDownMenuPath(path, from, value)).toEqual(expected)
  })

  it('goes back one level, and stays at the root', () => {
    expect(popDrillDownMenuPath(['men', 'shoes'])).toEqual(['men'])
    expect(popDrillDownMenuPath([])).toEqual([])
  })

  it.each([
    { value: 'shoes', expected: ['men'] },
    { value: 'men', expected: [] },
    { value: 'unknown', expected: ['men', 'shoes'] },
  ])('closes $value and what it opened', ({ value, expected }) => {
    expect(truncateDrillDownMenuPath(['men', 'shoes'], value)).toEqual(expected)
  })

  it('closes the last of a level given twice, as Escape does', () => {
    const path = ['men', 'sale', 'men']
    expect(truncateDrillDownMenuPath(path, 'men')).toEqual(popDrillDownMenuPath(path))
  })

  it('compares paths by their values', () => {
    expect(isSameDrillDownMenuPath(['men'], ['men'])).toBe(true)
    expect(isSameDrillDownMenuPath(['men'], ['men', 'shoes'])).toBe(false)
    expect(isSameDrillDownMenuPath(['men'], ['women'])).toBe(false)
  })
})

describe('getDrillDownMenuPosition', () => {
  it.each([
    { path: [], root: 'active', men: 'ahead', shoes: 'ahead' },
    { path: ['men'], root: 'behind', men: 'active', shoes: 'ahead' },
    { path: ['men', 'shoes'], root: 'behind', men: 'behind', shoes: 'active' },
    { path: ['unknown'], root: 'behind', men: 'ahead', shoes: 'ahead' },
  ])('$path: root $root, men $men, shoes $shoes', ({ path, root, men, shoes }) => {
    expect(getDrillDownMenuPosition(path, undefined)).toBe(root)
    expect(getDrillDownMenuPosition(path, 'men')).toBe(men)
    expect(getDrillDownMenuPosition(path, 'shoes')).toBe(shoes)
  })

  it('shows the root for an empty path, else the last value', () => {
    expect(getDrillDownMenuActive([])).toBe(undefined)
    expect(getDrillDownMenuActive(['men', 'shoes'])).toBe('shoes')
  })
})

describe('getDrillDownMenuDirection', () => {
  it.each([
    { name: 'a level opens', from: [], to: ['men'], expected: 'forward' },
    { name: 'two levels open', from: [], to: ['men', 'shoes'], expected: 'forward' },
    { name: 'a level closes', from: ['men', 'shoes'], to: ['men'], expected: 'backward' },
    { name: 'the root shows', from: ['men', 'shoes'], to: [], expected: 'backward' },
    { name: 'another branch', from: ['men', 'shoes'], to: ['women'], expected: 'forward' },
    { name: 'the same level', from: ['men', 'sale'], to: ['women', 'sale'], expected: 'none' },
  ])('$name: $expected', ({ from, to, expected }) => {
    expect(getDrillDownMenuDirection(from, to)).toBe(expected)
  })
})

describe('getDrillDownMenuLeft', () => {
  it.each([
    { from: ['men', 'shoes'], to: ['men'], expected: 'shoes' },
    { from: ['men', 'shoes'], to: [], expected: 'men' },
    { from: ['men'], to: ['men', 'shoes'], expected: undefined },
    { from: ['men', 'shoes'], to: ['women'], expected: undefined },
  ])('$from to $to left $expected', ({ from, to, expected }) => {
    expect(getDrillDownMenuLeft(from, to)).toBe(expected)
  })
})

describe('getDrillDownMenuKeyAction', () => {
  const action = (key: string, input: Partial<DrillDownMenuKeyInput> = {}) =>
    getDrillDownMenuKeyAction({
      key,
      modified: false,
      composing: false,
      editable: false,
      trigger: false,
      rtl: false,
      depth: 1,
      navigationKeys: true,
      ...input,
    })

  it.each([
    { rtl: false, opens: 'ArrowRight', back: 'ArrowLeft' },
    { rtl: true, opens: 'ArrowLeft', back: 'ArrowRight' },
  ])('opens a Trigger with $opens and goes back with $back (rtl $rtl)', ({ rtl, opens, back }) => {
    expect(action(opens, { rtl, trigger: true })).toBe('open')
    expect(action(opens, { rtl })).toBe(null)
    expect(action(back, { rtl })).toBe('back')
    expect(action(back, { rtl, trigger: true })).toBe('back')
    expect(action(back, { rtl, depth: 0 })).toBe(null)
  })

  it('leaves Escape at the root', () => {
    expect(action('Escape')).toBe('escape')
    expect(action('Escape', { depth: 0 })).toBe(null)
  })

  it.each(['ArrowDown', 'ArrowUp', 'Home', 'End'])('moves focus with %s', (key) => {
    expect(action(key)).toBe('move')
    expect(action(key, { navigationKeys: false })).toBe(null)
    expect(action(key, { editable: true })).toBe(null)
  })

  it('keeps only Escape without `navigationKeys` and in a text field', () => {
    for (const input of [{ navigationKeys: false }, { editable: true }]) {
      expect(action('ArrowLeft', input)).toBe(null)
      expect(action('ArrowRight', { ...input, trigger: true })).toBe(null)
      expect(action('Escape', input)).toBe('escape')
    }
  })

  it('ignores a key with a modifier or in a composition', () => {
    for (const input of [{ modified: true }, { composing: true }]) {
      for (const key of ['Escape', 'ArrowLeft', 'ArrowDown']) expect(action(key, input)).toBe(null)
    }
  })

  it('handles no other key', () => {
    for (const key of ['Enter', ' ', 'Tab', 'a']) expect(action(key, { trigger: true })).toBe(null)
  })
})

describe('getDrillDownMenuLabels', () => {
  it('keeps the default of a label not given, and an empty one', () => {
    expect(getDrillDownMenuLabels(undefined).back).toBe('Back')
    expect(getDrillDownMenuLabels({ back: undefined }).back).toBe('Back')
    expect(getDrillDownMenuLabels({ back: '' }).back).toBe('')
  })
})

describe('the warnings', () => {
  const level = (value?: string, facts: object = {}) => ({
    value,
    nested: false,
    back: value !== undefined,
    empty: false,
    ...facts,
  })
  const levels = [level(), level('men')]

  it('has none for a complete menu, nor for a level whose content comes later', () => {
    expect(getDrillDownMenuWarnings({ path: ['men'], levels, triggers: ['men'] })).toEqual([])
    const later = [level(), level('men', { back: false, empty: true })]
    expect(getDrillDownMenuWarnings({ path: [], levels: later, triggers: [] })).toEqual([])
  })

  it.each([
    {
      name: 'two roots',
      facts: { levels: [level(), level()] },
      expected: DRILL_DOWN_MENU_ROOTS_WARNING,
    },
    {
      name: 'a value given twice',
      facts: { levels: [...levels, level('men')] },
      expected: getDrillDownMenuDuplicateWarning('men'),
    },
    {
      name: 'a nested Level',
      facts: { levels: [level(), level('men', { nested: true })] },
      expected: DRILL_DOWN_MENU_NESTED_WARNING,
    },
    {
      name: 'an unknown value in the path',
      facts: { path: ['men', 'gone'] },
      expected: getDrillDownMenuPathWarning('gone'),
    },
    {
      name: 'a value twice in the path',
      facts: { path: ['men', 'men'] },
      expected: getDrillDownMenuRepeatWarning('men'),
    },
    {
      name: 'a Trigger of no Level',
      facts: { triggers: ['men', 'gone', 'gone'] },
      expected: getDrillDownMenuTriggerWarning('gone'),
    },
    {
      name: 'a Level with no Back',
      facts: { levels: [level(), level('men', { back: false })] },
      expected: getDrillDownMenuBackWarning('men'),
    },
  ])('warns for $name', ({ facts, expected }) => {
    expect(getDrillDownMenuWarnings({ path: [], levels, triggers: [], ...facts })).toEqual([
      expected,
    ])
  })
})
