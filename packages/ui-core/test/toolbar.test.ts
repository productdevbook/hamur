import { describe, expect, it, vi } from 'vitest'
import {
  getToolbarButtonRenderProps,
  getToolbarDisabledIndices,
  getToolbarGroupProps,
  getToolbarInputProps,
  getToolbarProps,
  getToolbarSeparatorOrientation,
  resolveToolbarGroupDisabled,
  resolveToolbarItemDisabled,
  TOOLBAR_LINK_METADATA,
} from '../src/toolbar'

describe('toolbar', () => {
  it('describes the toolbar and its group by role and orientation', () => {
    expect(getToolbarProps('vertical')).toEqual({
      'aria-orientation': 'vertical',
      role: 'toolbar',
    })
    expect(getToolbarGroupProps()).toEqual({ role: 'group' })
  })

  it.each([
    { name: 'the toolbar', toolbar: true, group: false, own: false, expected: true },
    { name: 'the group', toolbar: false, group: true, own: false, expected: true },
    { name: 'its own prop', toolbar: false, group: false, own: true, expected: true },
    { name: 'nothing', toolbar: false, group: false, own: false, expected: false },
  ])('disables an item through $name', ({ toolbar, group, own, expected }) => {
    expect(
      resolveToolbarItemDisabled({
        toolbarDisabled: toolbar,
        groupDisabled: group,
        disabled: own,
      }),
    ).toBe(expected)
  })

  it('disables an item outside a group by the toolbar or its prop', () => {
    expect(
      resolveToolbarItemDisabled({
        toolbarDisabled: false,
        groupDisabled: undefined,
        disabled: false,
      }),
    ).toBe(false)
    expect(resolveToolbarGroupDisabled(true, false)).toBe(true)
    expect(resolveToolbarGroupDisabled(false, true)).toBe(true)
    expect(resolveToolbarGroupDisabled(false, false)).toBe(false)
  })

  it('removes only disabled items that are not focusable when disabled from roving focus', () => {
    const indices = getToolbarDisabledIndices([
      { index: 0, disabled: true, focusableWhenDisabled: true },
      { index: 1, disabled: true, focusableWhenDisabled: false },
      { index: 2, disabled: false, focusableWhenDisabled: false },
      { index: 3, disabled: true, focusableWhenDisabled: false },
    ])
    expect(indices).toEqual([1, 3])
  })

  it('keeps links in roving focus', () => {
    expect(getToolbarDisabledIndices([{ index: 0, ...TOOLBAR_LINK_METADATA }])).toEqual([])
  })

  it('puts a separator across the toolbar', () => {
    expect(getToolbarSeparatorOrientation('horizontal')).toBe('vertical')
    expect(getToolbarSeparatorOrientation('vertical')).toBe('horizontal')
  })

  it('forwards disabled to a custom render element only', () => {
    expect(getToolbarButtonRenderProps(true, true)).toEqual({ disabled: true })
    expect(getToolbarButtonRenderProps(true, false)).toEqual({ disabled: false })
    expect(getToolbarButtonRenderProps(false, true)).toEqual({})
  })

  it('prevents a disabled input from taking clicks and pointer presses', () => {
    const disabledProps = getToolbarInputProps(true)
    const enabledProps = getToolbarInputProps(false)
    for (const name of ['onClick', 'onPointerDown']) {
      const blocked = { preventDefault: vi.fn() }
      disabledProps[name](blocked)
      expect(blocked.preventDefault).toHaveBeenCalledTimes(1)

      const allowed = { preventDefault: vi.fn() }
      enabledProps[name](allowed)
      expect(allowed.preventDefault).not.toHaveBeenCalled()
    }
  })
})
