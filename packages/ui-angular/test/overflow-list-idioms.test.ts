import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { OverflowList } from '../src/overflow-list'
import type { OverflowListRootActions } from '../src/overflow-list'
import { flush, isJSDOM, render, screen } from './helpers'

describe('OverflowList idioms', () => {
  it.skipIf(!isJSDOM)('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [OverflowList],
      template: `<div
        hamurOverflowListRoot
        #r="hamurOverflowListRoot"
        [maxVisibleItems]="2"
        orientation="horizontal"
        data-testid="root"
      >
        <div hamurOverflowListItem value="A" data-testid="a">A</div>
        <div hamurOverflowListItem value="B" pinned>B</div>
        <div hamurOverflowListItem value="C" data-testid="c">C</div>
        <div
          hamurOverflowListIndicator
          #i="hamurOverflowListIndicator"
          data-testid="indicator"
        ></div>
        <output data-testid="out"
          >{{ r.state().hiddenCount }}|{{ r.state().overflowing }}|{{ r.state().orientation }}|{{
            i.state().hiddenCount
          }}|{{ i.state().label }}|{{ r.hiddenItems().length }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('out').textContent).toBe('1|true|horizontal|1|More items|1')
  })

  it.skipIf(!isJSDOM)(
    'keeps what the template wrote: static attributes, bindings, classes and styles',
    async () => {
      const color = signal('red')
      const label = signal('Item label')
      @Component({
        imports: [OverflowList],
        template: `<div
          hamurOverflowListRoot
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <div
            hamurOverflowListItem
            value="A"
            role="listitem"
            [attr.aria-label]="label()"
            data-testid="item"
          >
            A
          </div>
          <div hamurOverflowListIndicator class="ind" data-testid="indicator" title="more"></div>
        </div>`,
      })
      class Host {
        color = color
        label = label
      }
      await render(Host)
      const root = screen.getByTestId('root')
      expect(root).toHaveClass('a', 'b')
      expect(root.style.color).toBe('red')
      expect(root).toHaveAttribute('data-extra', 'x')
      expect(root).toHaveAttribute('data-bound', 'red')
      color.set('blue')
      await flush()
      expect(root.style.color).toBe('blue')
      expect(root).toHaveAttribute('data-bound', 'blue')
      const item = screen.getByTestId('item')
      expect(item).toHaveAttribute('role', 'listitem')
      expect(item).toHaveAttribute('aria-label', 'Item label')
      label.set('Next label')
      await flush()
      expect(item).toHaveAttribute('aria-label', 'Next label')
      expect(screen.getByTestId('indicator')).toHaveClass('ind')
      expect(screen.getByTestId('indicator')).toHaveAttribute('title', 'more')
    },
  )

  it.skipIf(!isJSDOM)(
    'takes the function forms of class and style beside the template ones',
    async () => {
      @Component({
        imports: [OverflowList],
        template: `<div
          hamurOverflowListRoot
          [maxVisibleItems]="1"
          class="own"
          [className]="rootClass"
          [styleFn]="rootStyle"
          data-testid="root"
        >
          <div hamurOverflowListItem value="A">A</div>
          <div
            hamurOverflowListItem
            value="B"
            [className]="itemClass"
            [styleFn]="itemStyle"
            data-testid="b"
          >
            B
          </div>
          <div
            hamurOverflowListIndicator
            [className]="indicatorClass"
            data-testid="indicator"
          ></div>
        </div>`,
      })
      class Host {
        rootClass = (state: { overflowing: boolean }) => (state.overflowing ? 'over' : 'fit')
        rootStyle = (state: { hiddenCount: number }) => ({
          opacity: state.hiddenCount ? '0.5' : '1',
        })
        itemClass = (state: { hidden: boolean }) => (state.hidden ? 'gone' : 'shown')
        itemStyle = (state: { hidden: boolean }) => ({ order: state.hidden ? '2' : '1' })
        indicatorClass = (state: { hiddenCount: number }) => `count-${state.hiddenCount}`
      }
      await render(Host)
      await flush()
      expect(screen.getByTestId('root')).toHaveClass('own', 'over')
      expect(screen.getByTestId('root')).toHaveStyle({ opacity: '0.5' })
      expect(screen.getByTestId('b')).toHaveClass('gone')
      expect(screen.getByTestId('b')).toHaveStyle({ order: '2' })
      expect(screen.getByTestId('indicator')).toHaveClass('count-1')
    },
  )

  it.skipIf(!isJSDOM)('reads boolean and number inputs as attributes and as bindings', async () => {
    @Component({
      imports: [OverflowList],
      template: `<div
          hamurOverflowListRoot
          [maxVisibleItems]="1"
          orientation="vertical"
          data-testid="root"
        >
          <div hamurOverflowListItem value="A" priority="3" data-testid="a">A</div>
          <div hamurOverflowListItem value="B" pinned data-testid="b">B</div>
          <div hamurOverflowListItem value="C" [pinned]="false" [priority]="1" data-testid="c">
            C
          </div>
          <div hamurOverflowListIndicator alwaysVisible data-testid="indicator"></div>
        </div>
        <div hamurOverflowListRoot data-testid="fit">
          <div hamurOverflowListItem value="A">A</div>
          <div hamurOverflowListIndicator data-testid="quiet"></div>
        </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('b')).toHaveAttribute('data-pinned')
    expect(screen.getByTestId('c')).not.toHaveAttribute('data-pinned')
    expect(screen.getByTestId('b')).not.toHaveAttribute('hidden')
    expect(screen.getByTestId('a')).toHaveAttribute('hidden')
    expect(screen.getByTestId('c')).toHaveAttribute('hidden')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-hidden-count', '2')
    expect(screen.getByTestId('quiet')).toHaveAttribute('hidden')
    expect(screen.getByTestId('fit')).not.toHaveAttribute('data-overflowing')
  })

  it.skipIf(!isJSDOM)(
    'calls the onHiddenItemsChange input, fills actionsRef and fills the label',
    async () => {
      const changed = vi.fn()
      const actions: { current: OverflowListRootActions | null } = { current: null }
      @Component({
        imports: [OverflowList],
        template: `<div
          hamurOverflowListRoot
          [maxVisibleItems]="1"
          [onHiddenItemsChange]="changed"
          [actionsRef]="actions"
          [labels]="{ indicator: 'Mehr, {count}' }"
        >
          <div hamurOverflowListItem value="A">A</div>
          <div hamurOverflowListItem value="B">B</div>
          <div hamurOverflowListIndicator #i="hamurOverflowListIndicator" data-testid="indicator">
            <span data-testid="label">{{ i.state().label }}</span>
          </div>
        </div>`,
      })
      class Host {
        changed = changed
        actions = actions
      }
      await render(Host)
      await flush()
      expect(changed).toHaveBeenCalledTimes(1)
      expect(changed.mock.calls[0][0]).toEqual([{ value: 'B', index: 1 }])
      expect(changed.mock.calls[0][1].reason).toBe('initial')
      expect(actions.current).not.toBe(null)
      expect(typeof actions.current!.measure).toBe('function')
      actions.current!.measure()
      expect(screen.getByTestId('label').textContent).toBe('Mehr, 1')
    },
  )

  it('refuses a part outside its Root with the Root-context message', async () => {
    @Component({
      imports: [OverflowList],
      template: `<div hamurOverflowListItem value="A"></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/OverflowListRootContext is missing/)
  })
})
