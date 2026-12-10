import { describe, expect, it, vi } from 'vitest'
import {
  findFirstEnabledTabValue,
  findSelectedTab,
  findTabKey,
  getTabActivationDirection,
  getTabAriaProps,
  getTabIdByPanelValue,
  getTabIndicatorRenderState,
  getTabPanelProps,
  getTabsListProps,
  pickTabOffsets,
  resolveTabActivationDirectionState,
  resolveTranslateLength,
  shouldActivateTabOnFocus,
  TabsValueReconciler,
} from '../src/tabs'

describe('tabs props', () => {
  it('marks only a vertical tab list with aria-orientation', () => {
    expect(getTabsListProps('horizontal')).toEqual({
      'aria-orientation': undefined,
      role: 'tablist',
    })
    expect(getTabsListProps('vertical')['aria-orientation']).toBe('vertical')
  })

  it('links a tab to its panel and back', () => {
    expect(getTabAriaProps({ id: 't', active: true, panelId: 'p' })).toEqual({
      role: 'tab',
      'aria-controls': 'p',
      'aria-selected': true,
      id: 't',
    })
    expect(
      getTabPanelProps({ id: 'p', correspondingTabId: 't', hidden: false, open: true }),
    ).toEqual({ 'aria-labelledby': 't', hidden: false, id: 'p', role: 'tabpanel', tabIndex: 0 })
    expect(
      getTabPanelProps({ id: 'p', correspondingTabId: 't', hidden: true, open: false }).tabIndex,
    ).toBe(-1)
  })
})

describe('tab lookups', () => {
  const tabs = [
    { value: 'a', disabled: true, id: 'ta' },
    { value: 'b', disabled: false, id: 'tb' },
    { value: 'c', disabled: false, id: 'tc' },
  ]

  it('finds the key, selected tab, panel tab id and first enabled value', () => {
    const map = new Map(tabs.map((tab, index) => [`el${index}`, tab]))
    expect(findTabKey(map, 'c')).toBe('el2')
    expect(findTabKey(map, 'x')).toBe(null)
    expect(findSelectedTab(tabs, 'b')).toBe(tabs[1])
    expect(findSelectedTab(tabs, 'x')).toBe(undefined)
    expect(getTabIdByPanelValue(tabs, 'c')).toBe('tc')
    expect(findFirstEnabledTabValue(tabs)).toBe('b')
    expect(findFirstEnabledTabValue([tabs[0]])).toBe(undefined)
  })
})

describe('getTabActivationDirection', () => {
  it.each([
    {
      name: 'right for a later tab',
      orientation: 'horizontal',
      from: 10,
      to: 50,
      expected: 'right',
    },
    {
      name: 'left for an earlier tab',
      orientation: 'horizontal',
      from: 50,
      to: 10,
      expected: 'left',
    },
    { name: 'down for a lower tab', orientation: 'vertical', from: 10, to: 50, expected: 'down' },
    { name: 'up for a higher tab', orientation: 'vertical', from: 50, to: 10, expected: 'up' },
    {
      name: 'none at the same position',
      orientation: 'horizontal',
      from: 10,
      to: 10,
      expected: 'none',
    },
  ] as const)('is $name', ({ orientation, from, to, expected }) => {
    expect(
      getTabActivationDirection({
        oldValue: 'a',
        newValue: 'b',
        orientation,
        oldPosition: from,
        newPosition: to,
      }),
    ).toBe(expected)
  })

  it('is none without both values', () => {
    expect(
      getTabActivationDirection({
        oldValue: null,
        newValue: 1,
        orientation: 'horizontal',
        oldPosition: 0,
        newPosition: 10,
      }),
    ).toBe('none')
  })

  it('compares comparable values when a tab is not registered yet', () => {
    const base = { orientation: 'horizontal', oldPosition: 5, newPosition: undefined } as const
    expect(getTabActivationDirection({ ...base, oldValue: 1, newValue: 2 })).toBe('right')
    expect(getTabActivationDirection({ ...base, oldValue: 'b', newValue: 'a' })).toBe('left')
    expect(getTabActivationDirection({ ...base, oldValue: 'a', newValue: 2 })).toBe('none')
    expect(getTabActivationDirection({ ...base, oldValue: {}, newValue: {} })).toBe('none')
    // Neither tab registered: nothing moved.
    expect(
      getTabActivationDirection({
        ...base,
        oldPosition: undefined,
        oldValue: 1,
        newValue: 2,
      }),
    ).toBe('none')
  })
})

describe('resolveTabActivationDirectionState', () => {
  const base = {
    previousValue: 'a',
    value: 'b',
    committedDirection: 'none' as const,
    computeDirection: () => 'right' as const,
    hasTab: () => true,
  }

  it('keeps the committed direction while the value is unchanged', () => {
    const computeDirection = vi.fn(() => 'left' as const)
    const result = resolveTabActivationDirectionState({
      ...base,
      previousValue: 'b',
      committedDirection: 'right',
      computeDirection,
    })
    expect(result).toEqual({
      tabActivationDirection: 'right',
      nextPreviousValue: 'b',
      shouldSync: false,
    })
    expect(computeDirection).not.toHaveBeenCalled()
  })

  it('computes the direction on a value change and records the new value', () => {
    expect(resolveTabActivationDirectionState(base)).toEqual({
      tabActivationDirection: 'right',
      nextPreviousValue: 'b',
      shouldSync: true,
    })
  })

  it('keeps the previous value stale until the selected tab registers', () => {
    const result = resolveTabActivationDirectionState({ ...base, hasTab: () => false })
    expect(result.nextPreviousValue).toBe('a')
    expect(result.tabActivationDirection).toBe('right')
    expect(result.shouldSync).toBe(true)
  })

  it('does not wait for a tab when the previous value is empty', () => {
    const result = resolveTabActivationDirectionState({
      ...base,
      previousValue: null,
      hasTab: () => false,
    })
    expect(result.nextPreviousValue).toBe('b')
  })
})

describe('TabsValueReconciler', () => {
  const connected = { isConnected: true }

  function setup(options: { initialDefault?: unknown; explicit: boolean }) {
    const reconciler = new TabsValueReconciler(options.initialDefault ?? 0, options.explicit)
    const calls: unknown[][] = []
    const handlers = {
      commit: (value: unknown) => calls.push(['commit', value]),
      notify: (value: unknown, reason: string) => calls.push(['notify', value, reason]),
    }
    return { reconciler, calls, handlers }
  }

  it('reports the implicit initial selection once', () => {
    const { reconciler, calls, handlers } = setup({ explicit: false })
    const input = {
      value: 0,
      tabCount: 2,
      firstTab: connected,
      selected: { disabled: false },
      firstEnabledValue: 0,
    }
    reconciler.reconcile(input, handlers)
    reconciler.reconcile(input, handlers)
    expect(calls).toEqual([['notify', 0, 'initial']])
  })

  it('does not report an explicit default that matches a tab', () => {
    const { reconciler, calls, handlers } = setup({ explicit: true })
    reconciler.reconcile(
      {
        value: 0,
        tabCount: 1,
        firstTab: connected,
        selected: { disabled: false },
        firstEnabledValue: 0,
      },
      handlers,
    )
    expect(calls).toEqual([])
  })

  it('falls back from a disabled implicit default with the initial reason', () => {
    const { reconciler, calls, handlers } = setup({ explicit: false })
    reconciler.reconcile(
      {
        value: 0,
        tabCount: 2,
        firstTab: connected,
        selected: { disabled: true },
        firstEnabledValue: 1,
      },
      handlers,
    )
    expect(calls).toEqual([
      ['commit', 1],
      ['notify', 1, 'initial'],
    ])
  })

  it('honors a disabled explicit default until it was valid once', () => {
    const { reconciler, calls, handlers } = setup({ initialDefault: 0, explicit: true })
    const disabled = {
      value: 0,
      tabCount: 2,
      firstTab: connected,
      selected: { disabled: true },
      firstEnabledValue: 1,
    }
    reconciler.reconcile(disabled, handlers)
    expect(calls).toEqual([])

    reconciler.reconcile({ ...disabled, selected: { disabled: false } }, handlers)
    reconciler.reconcile(disabled, handlers)
    expect(calls).toEqual([
      ['commit', 1],
      ['notify', 1, 'disabled'],
    ])
  })

  it('falls back with the missing reason when the selected tab is gone', () => {
    const { reconciler, calls, handlers } = setup({ explicit: true })
    reconciler.reconcile(
      {
        value: 5,
        tabCount: 2,
        firstTab: connected,
        selected: undefined,
        firstEnabledValue: 0,
      },
      handlers,
    )
    expect(calls).toEqual([
      ['commit', 0],
      ['notify', 0, 'missing'],
    ])
  })

  it('does nothing when the selection already is the fallback', () => {
    const { reconciler, calls, handlers } = setup({ explicit: false })
    reconciler.reconcile(
      {
        value: null,
        tabCount: 1,
        firstTab: connected,
        selected: undefined,
        firstEnabledValue: undefined,
      },
      handlers,
    )
    expect(calls).toEqual([])
  })

  it('clears the value when every tab is removed and disconnected', () => {
    const { reconciler, calls, handlers } = setup({ explicit: true })
    const tab = { isConnected: true }
    reconciler.reconcile(
      {
        value: 0,
        tabCount: 1,
        firstTab: tab,
        selected: { disabled: false },
        firstEnabledValue: 0,
      },
      handlers,
    )
    const empty = {
      value: 0,
      tabCount: 0,
      firstTab: undefined,
      selected: undefined,
      firstEnabledValue: undefined,
    }

    // A Suspense boundary can empty the map while the tab stays connected.
    reconciler.reconcile(empty, handlers)
    expect(calls).toEqual([])

    tab.isConnected = false
    reconciler.reconcile(empty, handlers)
    expect(calls).toEqual([
      ['commit', null],
      ['notify', null, 'missing'],
    ])
  })

  it('does not clear a value before any tab registered', () => {
    const { reconciler, calls, handlers } = setup({ explicit: true })
    reconciler.reconcile(
      {
        value: 0,
        tabCount: 0,
        firstTab: undefined,
        selected: undefined,
        firstEnabledValue: undefined,
      },
      handlers,
    )
    expect(calls).toEqual([])
  })
})

describe('tab focus activation', () => {
  it.each([
    {
      name: 'keyboard focus',
      activateOnFocus: true,
      pressing: false,
      mainButton: false,
      expected: true,
    },
    {
      name: 'a main button press',
      activateOnFocus: true,
      pressing: true,
      mainButton: true,
      expected: true,
    },
    {
      name: 'a secondary press',
      activateOnFocus: true,
      pressing: true,
      mainButton: false,
      expected: false,
    },
    {
      name: 'the option off',
      activateOnFocus: false,
      pressing: false,
      mainButton: false,
      expected: false,
    },
  ])('activates on $name: $expected', ({ expected, ...options }) => {
    expect(shouldActivateTabOnFocus(options)).toBe(expected)
  })
})

describe('indicator geometry', () => {
  it('renders nothing for no active tab', () => {
    expect(getTabIndicatorRenderState(null)).toEqual({
      activeTabPosition: null,
      activeTabSize: null,
      style: undefined,
      hidden: true,
    })
  })

  it('maps the geometry to custom properties and hides an empty tab', () => {
    const geometry = { left: 1, right: 2, top: 3, bottom: 4, width: 10, height: 20 }
    const state = getTabIndicatorRenderState(geometry)
    expect(state.style).toEqual({
      '--active-tab-left': '1px',
      '--active-tab-right': '2px',
      '--active-tab-top': '3px',
      '--active-tab-bottom': '4px',
      '--active-tab-width': '10px',
      '--active-tab-height': '20px',
    })
    expect(state.activeTabSize).toEqual({ width: 10, height: 20 })
    expect(state.hidden).toBe(false)
    expect(getTabIndicatorRenderState({ ...geometry, width: 0 }).hidden).toBe(true)
  })

  it('uses the precise rect offsets only when both axes agree with the layout', () => {
    const layout = { left: 10, top: 20 }
    expect(
      pickTabOffsets({
        layout,
        rect: { left: 10.5, top: 20.25 },
        tabTranslation: { x: 0, y: 0 },
      }),
    ).toEqual({ left: 10.5, top: 20.25 })
    // One distorted axis rejects both.
    expect(
      pickTabOffsets({ layout, rect: { left: 10.5, top: 30 }, tabTranslation: { x: 0, y: 0 } }),
    ).toEqual(layout)
    // The tab's own translation is stripped from the comparison.
    expect(
      pickTabOffsets({ layout, rect: { left: 22, top: 20 }, tabTranslation: { x: 12, y: 0 } }),
    ).toEqual({ left: 22, top: 20 })
    expect(
      pickTabOffsets({
        layout,
        rect: { left: Number.NaN, top: 20 },
        tabTranslation: { x: 0, y: 0 },
      }),
    ).toEqual(layout)
  })

  it('resolves the translate longhand', () => {
    expect(resolveTranslateLength('12px', 100)).toBe(12)
    expect(resolveTranslateLength('50%', 80)).toBe(40)
    expect(resolveTranslateLength('calc(1px + 2%)', 80)).toBe(0)
    expect(resolveTranslateLength(undefined, 80)).toBe(0)
  })
})
