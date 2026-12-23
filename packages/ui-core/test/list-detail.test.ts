import { describe, expect, it } from 'vitest'
import {
  getListDetailActivationDirection,
  getListDetailFocusMove,
  getListDetailStacked,
  getListDetailView,
} from '../src/list-detail'
import type { ListDetailFocusInput } from '../src/list-detail'

describe('getListDetailView', () => {
  it('shows the list for `null` alone', () => {
    expect(getListDetailView(null)).toBe('list')
    expect(getListDetailView('a')).toBe('detail')
    expect(getListDetailView('')).toBe('detail')
  })
})

describe('getListDetailActivationDirection', () => {
  it('has none before a change, then the direction of the value it ended on', () => {
    expect(getListDetailActivationDirection('a', false)).toBe(undefined)
    expect(getListDetailActivationDirection('a', true)).toBe('forward')
    expect(getListDetailActivationDirection(null, true)).toBe('backward')
  })
})

describe('getListDetailStacked', () => {
  it.each([
    { root: true, list: true, detail: true, stacked: false },
    { root: true, list: true, detail: false, stacked: true },
    { root: true, list: false, detail: true, stacked: true },
    { root: true, list: false, detail: false, stacked: null },
    { root: false, list: false, detail: false, stacked: null },
  ])(
    'is $stacked with the root $root, the list $list and the detail $detail',
    ({ stacked, ...painted }) => {
      expect(getListDetailStacked(painted)).toBe(stacked)
    },
  )
})

describe('getListDetailFocusMove', () => {
  const input = (given: Partial<ListDetailFocusInput>): ListDetailFocusInput => ({
    from: null,
    to: null,
    stacked: true,
    focus: 'list',
    lost: false,
    ...given,
  })

  it.each<{ name: string; given: Partial<ListDetailFocusInput>; move: string | null }>([
    { name: 'into a detail that opens', given: { to: 'a' }, move: 'detail' },
    { name: 'back to the list', given: { from: 'a', focus: 'detail' }, move: 'list' },
    {
      name: 'to the start of another item',
      given: { from: 'a', to: 'b', focus: 'detail' },
      move: 'detail',
    },
    {
      name: 'out of the list a narrower layout hides',
      given: { from: 'a', to: 'a' },
      move: 'detail',
    },
    { name: 'out of the detail a narrower layout hides', given: { focus: 'detail' }, move: 'list' },
    {
      name: 'out of a separator a narrower layout hides',
      given: { from: 'a', to: 'a', focus: 'root', lost: true },
      move: 'detail',
    },
    {
      name: 'nowhere from the pane a narrower layout keeps',
      given: { from: 'a', to: 'a', focus: 'detail' },
      move: null,
    },
    {
      name: 'nowhere from a field beside the panes',
      given: { to: 'a', focus: 'root' },
      move: null,
    },
    { name: 'nowhere from outside', given: { to: 'a', focus: null }, move: null },
  ])('stacked, moves $name', ({ given, move }) => {
    expect(getListDetailFocusMove(input(given))).toBe(move)
  })

  it.each<{ name: string; given: Partial<ListDetailFocusInput>; move: string | null }>([
    { name: 'nowhere when an item opens', given: { to: 'a' }, move: null },
    {
      name: 'nowhere when the item changes',
      given: { from: 'a', to: 'b', focus: 'detail' },
      move: null,
    },
    {
      name: 'to the next item once the focused element is gone',
      given: { from: 'a', to: 'b', focus: 'detail', lost: true },
      move: 'detail',
    },
    {
      name: 'to the list once a deleted detail had it',
      given: { from: 'a', focus: 'detail', lost: true },
      move: 'list',
    },
    {
      name: 'within the list once a deleted row had it',
      given: { from: 'a', to: 'b', lost: true },
      move: 'list',
    },
    { name: 'nowhere with no change', given: {}, move: null },
    {
      name: 'into the detail once a wider layout took the focused Back',
      given: { from: 'a', to: 'a', focus: 'detail', lost: true },
      move: 'detail',
    },
  ])('side by side, moves $name', ({ given, move }) => {
    expect(getListDetailFocusMove(input({ stacked: false, ...given }))).toBe(move)
  })
})
