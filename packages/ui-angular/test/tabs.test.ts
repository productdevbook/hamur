import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tabs, TabsIndicator } from '../src/tabs'
import type { TabsRootValueChangeEvent } from '../src/tabs'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const BASIC = `
  <div hamurTabsRoot data-testid="root" [defaultValue]="defaultValue" [value]="value()" [orientation]="orientation"
    (valueChange)="onChange($event)">
    <div hamurTabsList data-testid="list" [activateOnFocus]="activateOnFocus" [loopFocus]="loopFocus">
      <button hamurTabsTab value="a" data-testid="tab-a">A</button>
      <button hamurTabsTab value="b" data-testid="tab-b" [disabled]="disableB()">B</button>
      <button hamurTabsTab value="c" data-testid="tab-c">C</button>
      <span hamurTabsIndicator #indicator="hamurTabsIndicator" data-testid="indicator"></span>
    </div>
    <div hamurTabsPanel value="a" data-testid="panel-a">Panel A</div>
    <div hamurTabsPanel value="b" data-testid="panel-b" [keepMounted]="keepMounted">Panel B</div>
    <div hamurTabsPanel value="c" data-testid="panel-c">Panel C</div>
  </div>
`

function create(
  options: {
    defaultValue?: string | number | null
    value?: string | number | null
    activateOnFocus?: boolean
    loopFocus?: boolean
    keepMounted?: boolean
    orientation?: 'horizontal' | 'vertical'
    accept?: boolean
  } = {},
) {
  const onChange = vi.fn()
  @Component({ imports: [Tabs], template: BASIC })
  class Host {
    defaultValue = options.defaultValue
    value = signal<string | number | null | undefined>(options.value)
    activateOnFocus = options.activateOnFocus ?? false
    loopFocus = options.loopFocus ?? true
    keepMounted = options.keepMounted ?? false
    orientation = options.orientation ?? 'horizontal'
    disableB = signal(false)
    onChange = (event: TabsRootValueChangeEvent) => {
      onChange(event.value, event.details)
      // A controlled root takes the change when its parent does.
      if (options.accept) {
        this.value.set(event.value)
      }
    }
  }
  return { Host, onChange }
}

describe('Tabs smoke', () => {
  it('wires the roles, selection and the ids between the tabs and the panels', async () => {
    const { Host } = create({ defaultValue: 'a' })
    await render(Host)
    expect(screen.getByRole('tablist')).toBe(screen.getByTestId('list'))
    const [a, b] = ['tab-a', 'tab-b'].map((id) => screen.getByTestId(id))
    expect(a).toHaveAttribute('role', 'tab')
    expect(a).toHaveAttribute('aria-selected', 'true')
    expect(a).toHaveAttribute('data-active')
    expect(b).toHaveAttribute('aria-selected', 'false')
    const panel = screen.getByTestId('panel-a')
    expect(panel).toHaveAttribute('role', 'tabpanel')
    expect(panel).toHaveAttribute('aria-labelledby', a.id)
    expect(panel).toHaveAttribute('tabindex', '0')
    expect(a).toHaveAttribute('aria-controls', panel.id)
    // A panel that is not selected renders nothing.
    expect(screen.queryByTestId('panel-b')).not.toBeInTheDocument()
    expect(b).not.toHaveAttribute('aria-controls')
    expect(screen.getByTestId('root')).toHaveAttribute('data-activation-direction', 'none')
    expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'horizontal')
  })

  it('selects the first tab when the default matches none and reports an initial change', async () => {
    const { Host, onChange } = create()
    await render(Host)
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'true')
    // The default is 0, which no tab has: the first enabled tab is the fallback, and with no
    // default given it is the implicit initial selection.
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0][0]).toBe('a')
    expect(onChange.mock.calls[0][1].reason).toBe('initial')
  })

  it('selects a tab on click and reports the details', async () => {
    const { Host, onChange } = create({ defaultValue: 'a' })
    const { user } = await render(Host)
    await user.click(screen.getByTestId('tab-c'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe('c')
    expect(onChange.mock.calls[0][1].reason).toBe('none')
    expect(onChange.mock.calls[0][1].activationDirection).toBeDefined()
    expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('panel-c')).toBeInTheDocument()
    expect(screen.queryByTestId('panel-a')).not.toBeInTheDocument()
  })

  it('does not select on a secondary button click', async () => {
    const { Host, onChange } = create({ defaultValue: 'a' })
    await render(Host)
    await fireEvent.click(screen.getByTestId('tab-c'), { button: 2 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps a controlled value until the parent takes the change', async () => {
    const { Host, onChange } = create({ value: 'a' })
    const { user, component, flush } = await render(Host)
    await user.click(screen.getByTestId('tab-c'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'true')
    component.value.set('c')
    await flush()
    expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'true')
    // A controlled value that matches no enabled tab is kept as it is.
    component.value.set(null)
    await flush()
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'false')
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument()
  })

  it('does not change when the change is canceled', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot defaultValue="a" (valueChange)="$event.details.cancel()">
        <div hamurTabsList>
          <button hamurTabsTab value="a" data-testid="a">A</button>
          <button hamurTabsTab value="b" data-testid="b">B</button>
        </div>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'false')
  })

  it('falls back to the first enabled tab when the selected one becomes disabled', async () => {
    const { Host, onChange } = create({ defaultValue: 'b' })
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
    onChange.mockClear()
    component.disableB.set(true)
    await flush()
    await waitFor(() =>
      expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'true'),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe('a')
    expect(onChange.mock.calls[0][1].reason).toBe('disabled')
    expect(onChange.mock.calls[0][1].activationDirection).toBe('none')
    expect(screen.getByTestId('root')).toHaveAttribute('data-activation-direction', 'none')
  })

  it('keeps an initially disabled explicit default selected, whatever the default becomes', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot [defaultValue]="defaultValue()">
        <div hamurTabsList>
          <button hamurTabsTab [value]="0" [disabled]="true" data-testid="t0">0</button>
          <button hamurTabsTab [value]="1" data-testid="t1">1</button>
          <button hamurTabsTab [value]="2" data-testid="t2">2</button>
        </div>
      </div>`,
    })
    class Host {
      defaultValue = signal(0)
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('t0')).toHaveAttribute('aria-selected', 'true')
    component.defaultValue.set(1)
    await flush()
    expect(screen.getByTestId('t0')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('t1')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('t2')).toHaveAttribute('aria-selected', 'false')
  })

  it('keeps a panel in the document with keepMounted, hidden', async () => {
    const { Host } = create({ defaultValue: 'a', keepMounted: true })
    await render(Host)
    const panel = screen.getByTestId('panel-b')
    expect(panel).toHaveAttribute('hidden')
    expect(panel).toHaveAttribute('data-hidden')
    expect(panel).toHaveAttribute('inert')
    expect(panel).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('panel-a')).not.toHaveAttribute('inert')
  })

  it('numbers the panels with data-index', async () => {
    const { Host } = create({ defaultValue: 'a', keepMounted: true })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('panel-b')).toHaveAttribute('data-index', '1'))
    expect(screen.getByTestId('panel-a')).toHaveAttribute('data-index', '0')
  })

  it('numbers a panel that mounts after the first render', async () => {
    const { Host } = create({ defaultValue: 'a' })
    const { user } = await render(Host)
    expect(screen.queryByTestId('panel-c')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('tab-c'))
    // Only the mounted panels are numbered (upstream's unmounted panels render nothing).
    await waitFor(() => expect(screen.getByTestId('panel-c')).toHaveAttribute('data-index', '0'))
  })

  it('renumbers a kept-mounted panel when an earlier panel unmounts', async () => {
    const { Host } = create({ defaultValue: 'a', keepMounted: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('panel-b')).toHaveAttribute('data-index', '1'))
    await user.click(screen.getByTestId('tab-c'))
    await waitFor(() => expect(screen.getByTestId('panel-c')).toHaveAttribute('data-index', '1'))
    expect(screen.queryByTestId('panel-a')).not.toBeInTheDocument()
    expect(screen.getByTestId('panel-b')).toHaveAttribute('data-index', '0')
  })
})

describe('Tabs keyboard', () => {
  it('moves the roving focus with the arrow keys, wraps and activates with Enter', async () => {
    const { Host, onChange } = create({ defaultValue: 'a' })
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('tab-a')).toHaveFocus()
    await user.keyboard('[ArrowRight]')
    // The disabled-able tab B is enabled here.
    expect(screen.getByTestId('tab-b')).toHaveFocus()
    expect(screen.getByTestId('tab-b')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('tab-a')).toHaveAttribute('tabindex', '-1')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('[Enter]')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('[End]')
    expect(screen.getByTestId('tab-c')).toHaveFocus()
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('tab-a')).toHaveFocus()
    await user.keyboard('[Home]')
    expect(screen.getByTestId('tab-a')).toHaveFocus()
  })

  it('does not wrap with loopFocus off', async () => {
    const { Host } = create({ defaultValue: 'a', loopFocus: false })
    const { user } = await render(Host)
    await user.keyboard('[Tab][ArrowLeft]')
    expect(screen.getByTestId('tab-a')).toHaveFocus()
  })

  it('activates on focus, with keys pressed back to back in one task', async () => {
    const { Host, onChange } = create({
      defaultValue: 'a',
      activateOnFocus: true,
      accept: true,
      value: 'a',
    })
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    // The second key starts from the tab the first one focused and activated, before the parent's
    // value has reached the root.
    await user.keyboard('[ArrowRight][ArrowRight]')
    expect(screen.getByTestId('tab-c')).toHaveFocus()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['b', 'c'])
    expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'false')
  })

  it('reports one change for two clicks on a tab in one task, before the parent value arrives', async () => {
    const { Host, onChange } = create({ value: 'a', accept: true })
    await render(Host)
    const b = screen.getByTestId('tab-b')
    b.click()
    b.click()
    await waitFor(() =>
      expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true'),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('moves the focus on with two arrow keys in one task and activates each tab once', async () => {
    const { Host, onChange } = create({
      value: 'a',
      activateOnFocus: true,
      accept: true,
    })
    await render(Host)
    screen.getByTestId('tab-a').focus()
    const press = () =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    press()
    press()
    await waitFor(() =>
      expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'true'),
    )
    expect(screen.getByTestId('tab-c')).toHaveFocus()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['b', 'c'])
  })

  it('does not activate on focus from a pointer press, but does from the keyboard', async () => {
    const { Host, onChange } = create({ defaultValue: 'a', activateOnFocus: true })
    const { user } = await render(Host)
    await user.click(screen.getByTestId('tab-b'))
    // The click activates it once, not once for the focus and once for the click.
    expect(onChange).toHaveBeenCalledTimes(1)
    await user.keyboard('[ArrowRight]')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange.mock.calls[1][0]).toBe('c')
  })

  it('skips a natively disabled tab in a single keypress', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot [value]="0">
        <div hamurTabsList>
          <button hamurTabsTab [value]="0" data-testid="t0"></button>
          <button hamurTabsTab [value]="1" [attr.disabled]="''" data-testid="t1"></button>
          <button hamurTabsTab [value]="2" data-testid="t2"></button>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const [first, , last] = [0, 1, 2].map((index) => screen.getByTestId(`t${index}`))
    first.focus()
    await fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(last).toHaveFocus()
    await fireEvent.keyDown(last, { key: 'ArrowLeft' })
    expect(first).toHaveFocus()
  })

  it('focuses a disabled tab (it stays focusable) without activating it', async () => {
    const { Host, onChange } = create({ defaultValue: 'a' })
    const { user, component, flush } = await render(Host)
    component.disableB.set(true)
    await flush()
    const b = screen.getByTestId('tab-b')
    expect(b).toHaveAttribute('aria-disabled', 'true')
    expect(b).toHaveAttribute('data-disabled')
    await user.keyboard('[Tab][ArrowRight]')
    expect(b).toHaveFocus()
    await user.keyboard('[Enter]')
    await user.click(b)
    expect(onChange).not.toHaveBeenCalled()
    // Its key events still reach the list: roving focus leaves it.
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('tab-c')).toHaveFocus()
  })
})

describe('Tabs indicator', () => {
  it('renders nothing without a selected tab, and is hidden without a measurable tab', async () => {
    const { Host } = create({ value: null })
    await render(Host)
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument()
  })

  it('exposes null active tab state when the selected value has no matching tab', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot value="missing">
        <div hamurTabsList>
          <button hamurTabsTab value="one">One</button>
          <span hamurTabsIndicator data-testid="bubble"></span>
        </div>
      </div>`,
    })
    class Host {
      indicator = viewChild.required(TabsIndicator)
    }
    const { component } = await render(Host)
    const state = component.indicator().state()
    expect(state.activeTabPosition).toBe(null)
    expect(state.activeTabSize).toBe(null)
    const bubble = screen.getByTestId('bubble')
    expect(bubble).toHaveAttribute('hidden')
    expect(bubble).toHaveAttribute('role', 'presentation')
    expect(bubble.style.getPropertyValue('--active-tab-left')).toBe('')
  })

  it.skipIf(isJSDOM)(
    'sets the position variables of the active tab and follows a resize',
    async () => {
      @Component({
        imports: [Tabs],
        template: `<div hamurTabsRoot [value]="50">
          <div
            hamurTabsList
            data-testid="list"
            style="width: 1200px; display: flex; overflow: hidden"
          >
            @for (i of items; track i) {
              <button
                hamurTabsTab
                [value]="i"
                [attr.data-testid]="'tab-' + i"
                style="width: 120px; flex-shrink: 0"
              >
                {{ i }}
              </button>
            }
            <span hamurTabsIndicator data-testid="bubble"></span>
          </div>
        </div>`,
      })
      class Host {
        items = Array.from({ length: 100 }, (_, i) => i + 1)
      }
      await render(Host)
      const bubble = screen.getByTestId('bubble')
      const list = screen.getByTestId('list')
      const active = () => screen.getByRole('tab', { selected: true })
      const expectVariables = () => {
        const tab = active()
        const relativeLeft =
          tab.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft
        expect(parseFloat(bubble.style.getPropertyValue('--active-tab-left'))).toBeCloseTo(
          relativeLeft,
          0,
        )
        expect(parseFloat(bubble.style.getPropertyValue('--active-tab-width'))).toBeCloseTo(
          tab.offsetWidth,
          0,
        )
      }
      await waitFor(() => expectVariables())

      // One tab resizes: the indicator measures again, without a burst of style writes.
      const styleWrites = vi.fn()
      const observer = new MutationObserver((records) => styleWrites(records.length))
      observer.observe(bubble, { attributes: true, attributeFilter: ['style'] })
      screen.getByTestId('tab-1').setAttribute('style', 'width: 180px; flex-shrink: 0;')
      await waitFor(() => expectVariables())
      observer.disconnect()
      const writes = styleWrites.mock.calls.reduce((sum, call) => sum + call[0], 0)
      expect(writes).toBeLessThan(5)
    },
  )
})

describe.skipIf(isJSDOM)('Tabs activation direction', () => {
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

  it.each([
    { orientation: 'horizontal' as const, forward: 'right', back: 'left' },
    { orientation: 'vertical' as const, forward: 'down', back: 'up' },
  ])(
    'sets data-activation-direction on a click with orientation=$orientation',
    async ({ orientation, forward, back }) => {
      @Component({
        imports: [Tabs],
        template: `<div hamurTabsRoot data-testid="root" [orientation]="orientation">
          <div hamurTabsList>
            <button
              hamurTabsTab
              [value]="0"
              data-testid="t0"
              [style.display]="orientation === 'vertical' ? 'block' : null"
            ></button>
            <button
              hamurTabsTab
              [value]="1"
              data-testid="t1"
              [style.display]="orientation === 'vertical' ? 'block' : null"
            ></button>
          </div>
          <div hamurTabsPanel [value]="0" data-testid="p0"></div>
          <div hamurTabsPanel [value]="1" data-testid="p1"></div>
        </div>`,
      })
      class Host {
        orientation = orientation
      }
      const { user } = await render(Host)
      const root = screen.getByTestId('root')
      expect(root).toHaveAttribute('data-activation-direction', 'none')
      await user.click(screen.getByTestId('t1'))
      // The panel already has the direction in its first render after the selection.
      expect(screen.getByTestId('p1')).toHaveAttribute('data-activation-direction', forward)
      expect(root).toHaveAttribute('data-activation-direction', forward)
      await frame()
      await frame()
      await user.click(screen.getByTestId('t0'))
      expect(screen.getByTestId('p0')).toHaveAttribute('data-activation-direction', back)
      expect(root).toHaveAttribute('data-activation-direction', back)
    },
  )

  it.each([
    { orientation: 'horizontal' as const, forward: 'right', back: 'left' },
    { orientation: 'vertical' as const, forward: 'down', back: 'up' },
  ])(
    'updates data-activation-direction on programmatic value changes with orientation=$orientation',
    async ({ orientation, forward, back }) => {
      @Component({
        imports: [Tabs],
        template: `<div
          hamurTabsRoot
          data-testid="root"
          [value]="value()"
          [orientation]="orientation"
        >
          <div hamurTabsList>
            <button
              hamurTabsTab
              [value]="0"
              data-testid="t0"
              [style.display]="orientation === 'vertical' ? 'block' : null"
            ></button>
            <button
              hamurTabsTab
              [value]="1"
              data-testid="t1"
              [style.display]="orientation === 'vertical' ? 'block' : null"
            ></button>
          </div>
          <div hamurTabsPanel [value]="0" data-testid="p0"></div>
          <div hamurTabsPanel [value]="1" data-testid="p1"></div>
        </div>`,
      })
      class Host {
        orientation = orientation
        value = signal(0)
      }
      const { component, flush } = await render(Host)
      const root = screen.getByTestId('root')
      expect(root).toHaveAttribute('data-activation-direction', 'none')
      expect(screen.getByTestId('t0')).toHaveAttribute('data-activation-direction', 'none')
      component.value.set(1)
      await flush()
      expect(screen.getByTestId('p1')).toHaveAttribute('data-activation-direction', forward)
      expect(root).toHaveAttribute('data-activation-direction', forward)
      expect(screen.getByTestId('t1')).toHaveAttribute('data-activation-direction', forward)
      component.value.set(0)
      await flush()
      expect(screen.getByTestId('p0')).toHaveAttribute('data-activation-direction', back)
      expect(root).toHaveAttribute('data-activation-direction', back)
      expect(screen.getByTestId('t0')).toHaveAttribute('data-activation-direction', back)
    },
  )

  it.each([
    { name: 'numbers', tabs: [0, 1], added: 2, initial: 0 },
    {
      name: 'out of order strings',
      tabs: ['Overview', 'Projects'],
      added: 'Account',
      initial: 'Overview',
    },
  ])(
    'computes the direction when a tab is added and selected in one controlled update ($name)',
    async ({ tabs, added, initial }) => {
      @Component({
        imports: [Tabs],
        template: `<button data-testid="add" (click)="add()">Add and Select</button>
          <div hamurTabsRoot data-testid="root" [value]="value()">
            <div hamurTabsList>
              @for (tab of tabs(); track tab) {
                <button hamurTabsTab [value]="tab"></button>
              }
            </div>
            @for (tab of tabs(); track tab) {
              <div hamurTabsPanel [value]="tab" [attr.data-panel]="tab"></div>
            }
          </div>`,
      })
      class Host {
        tabs = signal<Array<string | number>>(tabs)
        value = signal<string | number>(initial)
        add() {
          this.tabs.set([...tabs, added])
          this.value.set(added)
        }
      }
      const { user } = await render(Host)
      const root = screen.getByTestId('root')
      expect(root).toHaveAttribute('data-activation-direction', 'none')
      await user.click(screen.getByTestId('add'))
      await waitFor(() => expect(root).toHaveAttribute('data-activation-direction', 'right'))
      expect(document.querySelector(`[data-panel="${added}"]`)).toHaveAttribute(
        'data-activation-direction',
        'right',
      )
    },
  )

  it('exposes the activation direction on the tabs', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot [value]="value()">
        <div hamurTabsList>
          <button hamurTabsTab [value]="0" data-testid="t0">0</button>
          <button hamurTabsTab [value]="1" data-testid="t1">1</button>
        </div>
      </div>`,
    })
    class Host {
      value = signal(0)
    }
    const { component, flush } = await render(Host)
    component.value.set(1)
    await flush()
    expect(screen.getByTestId('t1')).toHaveAttribute('data-active')
    expect(screen.getByTestId('t1')).toHaveAttribute('data-activation-direction', 'right')
  })
})
