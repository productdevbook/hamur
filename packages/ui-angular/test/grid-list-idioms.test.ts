import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { GridList } from '../src/grid-list'
import { flush, render, screen } from './helpers'

describe('GridList idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [GridList],
      template: `<div
          hamurGridListRoot
          #r="hamurGridListRoot"
          aria-label="Files"
          selectable
          multiple
        >
          <div hamurGridListItem #i="hamurGridListItem" value="a" data-testid="a">
            <div hamurGridListItemContent>
              <span hamurGridListItemIndicator #n="hamurGridListItemIndicator" keepMounted></span>
              <span hamurGridListItemText>A</span>
            </div>
          </div>
        </div>
        <output data-testid="out"
          >{{ r.state().layout }}|{{ r.state().multiple }}|{{ r.state().empty }}|{{
            i.state().selected
          }}|{{ n.state().selected }}</output
        >`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('list|true|false|false|false')
    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('out').textContent).toBe('list|true|false|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [GridList],
      template: `<div
          hamurGridListRoot
          aria-label="Files"
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <div hamurGridListGroup class="g1" data-extra="group" data-testid="group">
            <div hamurGridListGroupLabel class="gl1" data-extra="label" data-testid="label">
              Group
            </div>
            <div
              hamurGridListItem
              value="a"
              class="i1"
              [class.i2]="true"
              [style.color]="color()"
              data-extra="item"
              [attr.data-bound]="color()"
              data-testid="item"
            >
              <div
                hamurGridListItemContent
                class="c1"
                [style.color]="color()"
                data-extra="content"
                data-testid="content"
              >
                <span hamurGridListItemText class="t1" data-extra="text" data-testid="text">A</span>
                <span hamurGridListItemDescription class="d1" data-extra="desc" data-testid="desc"
                  >B</span
                >
                <span
                  hamurGridListItemIndicator
                  class="n1"
                  keepMounted
                  data-extra="ind"
                  data-testid="ind"
                ></span>
                <span
                  hamurGridListItemHandle
                  class="h1"
                  data-extra="handle"
                  data-testid="handle"
                ></span>
              </div>
            </div>
          </div>
        </div>
        <div hamurGridListRoot aria-label="Empty">
          <div
            hamurGridListEmpty
            class="e1"
            [style.color]="color()"
            data-extra="empty"
            data-testid="empty"
          >
            none
          </div>
        </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('aria-label', 'Files')
    expect(screen.getByTestId('group')).toHaveClass('g1')
    expect(screen.getByTestId('group')).toHaveAttribute('data-extra', 'group')
    expect(screen.getByTestId('label')).toHaveClass('gl1')
    expect(screen.getByTestId('item')).toHaveClass('i1', 'i2')
    expect(screen.getByTestId('item')).toHaveAttribute('data-extra', 'item')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('content')).toHaveClass('c1')
    expect(screen.getByTestId('text')).toHaveClass('t1')
    expect(screen.getByTestId('desc')).toHaveClass('d1')
    expect(screen.getByTestId('ind')).toHaveClass('n1')
    expect(screen.getByTestId('handle')).toHaveClass('h1')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-extra', 'empty')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('item').style.color).toBe('blue')
    expect(screen.getByTestId('content').style.color).toBe('blue')
    expect(screen.getByTestId('empty').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [GridList],
      template: `<div
          hamurGridListRoot
          aria-label="Files"
          selectable
          class="own"
          [className]="rootClass"
          [styleFn]="rootStyle"
          data-testid="root"
        >
          <div
            hamurGridListItem
            value="a"
            [className]="itemClass"
            [styleFn]="itemStyle"
            data-testid="item"
          >
            <div hamurGridListItemContent [className]="contentClass" data-testid="content">
              <span
                hamurGridListItemIndicator
                [className]="indicatorClass"
                keepMounted
                data-testid="ind"
              ></span>
            </div>
          </div>
        </div>
        <div hamurGridListRoot aria-label="Empty">
          <div hamurGridListEmpty [className]="emptyClass" data-testid="empty">none</div>
        </div>`,
    })
    class Host {
      rootClass = (state: { selectable: boolean }) => (state.selectable ? 'sel' : 'plain')
      rootStyle = (state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' })
      itemClass = (state: { selected: boolean }) => (state.selected ? 'on' : 'off')
      itemStyle = (state: { selected: boolean }) => ({ outlineWidth: state.selected ? '2px' : '0' })
      contentClass = (state: { selected: boolean }) => (state.selected ? 'c-on' : 'c-off')
      indicatorClass = (state: { selected: boolean }) => (state.selected ? 'i-on' : 'i-off')
      emptyClass = () => 'blank'
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'sel')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('item')).toHaveClass('off')
    expect(screen.getByTestId('content')).toHaveClass('c-off')
    expect(screen.getByTestId('ind')).toHaveClass('i-off')
    expect(screen.getByTestId('empty')).toHaveClass('blank')
    await user.click(screen.getByTestId('item'))
    expect(screen.getByTestId('item')).toHaveClass('on')
    expect(screen.getByTestId('item')).not.toHaveClass('off')
    expect(screen.getByTestId('content')).toHaveClass('c-on')
    expect(screen.getByTestId('ind')).toHaveClass('i-on')
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const multiple = signal(false)
    @Component({
      imports: [GridList],
      template: `<div
          hamurGridListRoot
          aria-label="Files"
          selectable
          disallowEmptySelection
          loopFocus
          allowMove
          layout="grid"
          data-testid="root"
        >
          <div hamurGridListItem value="a" data-testid="a">
            <div hamurGridListItemContent><span hamurGridListItemText>A</span></div>
          </div>
          <div hamurGridListItem value="b" disabled data-testid="b">
            <div hamurGridListItemContent><span hamurGridListItemText>B</span></div>
          </div>
          <div hamurGridListItem value="c" selectable="false" data-testid="c">
            <div hamurGridListItemContent><span hamurGridListItemText>C</span></div>
          </div>
        </div>
        <div hamurGridListRoot aria-label="Off" disabled data-testid="disabled">
          <div hamurGridListItem value="d" data-testid="d">
            <div hamurGridListItemContent><span hamurGridListItemText>D</span></div>
          </div>
        </div>
        <div
          hamurGridListRoot
          aria-label="Bound"
          [selectable]="true"
          [multiple]="multiple()"
          data-testid="bound"
        >
          <div hamurGridListItem value="e">
            <div hamurGridListItemContent><span hamurGridListItemText>E</span></div>
          </div>
        </div>`,
    })
    class Host {
      multiple = multiple
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'grid')
    expect(root).toHaveAttribute('data-layout', 'grid')
    expect(root).toHaveAttribute('data-selectable')
    expect(root).not.toHaveAttribute('data-multiple')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('a')).toHaveAttribute('draggable', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('c')).not.toHaveAttribute('aria-selected')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('d')).not.toHaveAttribute('tabindex')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-multiple')
    multiple.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('data-multiple')
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('emits valueChange and itemMove with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    const moves = vi.fn()
    @Component({
      imports: [GridList],
      template: `<div
        hamurGridListRoot
        aria-label="Files"
        selectable
        allowMove
        [defaultValue]="'a'"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        (itemMove)="moves($event.move, $event.details.reason)"
        data-testid="root"
      >
        <div hamurGridListItem value="a" data-testid="a">
          <div hamurGridListItemContent><span hamurGridListItemText>A</span></div>
        </div>
        <div hamurGridListItem value="b" data-testid="b">
          <div hamurGridListItemContent><span hamurGridListItemText>B</span></div>
        </div>
      </div>`,
    })
    class Host {
      values = values
      moves = moves
      refuse = true
    }
    const { user, component } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('b'))
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toBe('b')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    component.refuse = false
    await user.click(screen.getByTestId('b'))
    expect(values).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
    screen.getByTestId('a').focus()
    await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
    expect(moves).toHaveBeenCalledTimes(1)
    expect(moves.mock.calls[0][0]).toEqual(expect.objectContaining({ items: ['a'], target: 'b' }))
    expect(moves.mock.calls[0][1]).toBe('keyboard')
  })

  it('runs the onAction input of a row on Enter instead of selecting it', async () => {
    const action = vi.fn()
    @Component({
      imports: [GridList],
      template: `<div hamurGridListRoot aria-label="Files" selectable data-testid="root">
        <div hamurGridListItem value="a" [onAction]="onAction" data-testid="a">
          <div hamurGridListItemContent><span hamurGridListItemText>A</span></div>
        </div>
      </div>`,
    })
    class Host {
      onAction = action
    }
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{Enter}')
    expect(action).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('root').nextElementSibling).toHaveAttribute('role', 'status')
  })
})
