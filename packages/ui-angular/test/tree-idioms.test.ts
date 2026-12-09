import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tree } from '../src/tree'
import { flush, render, screen, withState } from './helpers'

describe('Tree idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Tree],
      template: `<div hamurTreeRoot #r="hamurTreeRoot" aria-label="Files" multiple>
          <div hamurTreeItem #i="hamurTreeItem" value="src" data-testid="src">
            <div hamurTreeItemContent #c="hamurTreeItemContent">
              <span hamurTreeItemToggle #t="hamurTreeItemToggle"></span>
              <span hamurTreeItemIndicator #n="hamurTreeItemIndicator" keepMounted></span>
              <span hamurTreeItemText>src</span>
            </div>
            <div hamurTreeGroup>
              <div hamurTreeItem value="index">
                <div hamurTreeItemContent><span hamurTreeItemText>index</span></div>
              </div>
            </div>
          </div>
        </div>
        <output data-testid="out"
          >{{ r.state().multiple }}|{{ r.state().empty }}|{{ i.state().expanded }}|{{
            i.state().selected
          }}|{{ t.state().expanded }}|{{ n.state().selected }}</output
        >`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|false|false|false|false|false')
    await user.click(screen.getByTestId('src'))
    await flush()
    expect(screen.getByTestId('out').textContent).toContain('true|false|true|true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Tree],
      template: `<div
          hamurTreeRoot
          aria-label="Files"
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <div
            hamurTreeItem
            value="src"
            class="i1"
            [class.i2]="true"
            [style.color]="color()"
            data-extra="item"
            [attr.data-bound]="color()"
            data-testid="item"
          >
            <div
              hamurTreeItemContent
              class="c1"
              data-extra="content"
              [style.color]="color()"
              data-testid="content"
            >
              <span hamurTreeItemToggle class="t1" data-extra="toggle" data-testid="toggle"></span>
              <span
                hamurTreeItemIndicator
                class="n1"
                keepMounted
                data-extra="ind"
                data-testid="ind"
              ></span>
              <span hamurTreeItemText class="x1" data-extra="text" data-testid="text">src</span>
            </div>
            <div
              hamurTreeGroup
              keepMounted
              class="g1"
              data-extra="group"
              [style.color]="color()"
              data-testid="group"
            >
              <div hamurTreeItem value="index">
                <div hamurTreeItemContent><span hamurTreeItemText>index</span></div>
              </div>
            </div>
          </div>
        </div>
        <div hamurTreeRoot aria-label="Empty">
          <div
            hamurTreeEmpty
            class="e1"
            data-extra="empty"
            [style.color]="color()"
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
    expect(screen.getByTestId('item')).toHaveClass('i1', 'i2')
    expect(screen.getByTestId('item')).toHaveAttribute('data-extra', 'item')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('content')).toHaveClass('c1')
    expect(screen.getByTestId('toggle')).toHaveClass('t1')
    expect(screen.getByTestId('ind')).toHaveClass('n1')
    expect(screen.getByTestId('text')).toHaveClass('x1')
    expect(screen.getByTestId('group')).toHaveClass('g1')
    expect(screen.getByTestId('group')).toHaveAttribute('data-extra', 'group')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('item').style.color).toBe('blue')
    expect(screen.getByTestId('content').style.color).toBe('blue')
    expect(screen.getByTestId('group').style.color).toBe('blue')
    expect(screen.getByTestId('empty').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [Tree],
      template: `<div
        hamurTreeRoot
        aria-label="Files"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div
          hamurTreeItem
          value="src"
          [className]="itemClass"
          [styleFn]="itemStyle"
          data-testid="item"
        >
          <div hamurTreeItemContent [className]="contentClass" data-testid="content">
            <span hamurTreeItemToggle [className]="toggleClass" data-testid="toggle"></span>
            <span hamurTreeItemText>src</span>
          </div>
          <div hamurTreeGroup [className]="groupClass" data-testid="group">
            <div hamurTreeItem value="index">
              <div hamurTreeItemContent><span hamurTreeItemText>index</span></div>
            </div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      rootClass = withState((state: { multiple: boolean }) => (state.multiple ? 'multi' : 'single'))
      rootStyle = withState((state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' }))
      itemClass = withState((state: { expanded: boolean }) => (state.expanded ? 'open' : 'shut'))
      itemStyle = withState((state: { expanded: boolean }) => ({
        outlineWidth: state.expanded ? '2px' : '0',
      }))
      contentClass = withState((state: { expanded: boolean }) =>
        state.expanded ? 'c-open' : 'c-shut',
      )
      toggleClass = withState((state: { expanded: boolean }) =>
        state.expanded ? 't-open' : 't-shut',
      )
      groupClass = (state: { open: boolean }) => (state.open ? 'g-open' : 'g-shut')
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'single')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('item')).toHaveClass('shut')
    expect(screen.getByTestId('content')).toHaveClass('c-shut')
    expect(screen.getByTestId('toggle')).toHaveClass('t-shut')
    screen.getByTestId('item').focus()
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(screen.getByTestId('item')).toHaveClass('open')
    expect(screen.getByTestId('item')).not.toHaveClass('shut')
    expect(screen.getByTestId('content')).toHaveClass('c-open')
    expect(screen.getByTestId('toggle')).toHaveClass('t-open')
    expect(screen.getByTestId('group')).toHaveClass('g-open')
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const multiple = signal(false)
    @Component({
      imports: [Tree],
      template: `<div
          hamurTreeRoot
          aria-label="Files"
          cascade
          multiple
          orientation="horizontal"
          data-testid="root"
        >
          <div hamurTreeItem value="a" data-testid="a">
            <div hamurTreeItemContent><span hamurTreeItemText>A</span></div>
          </div>
          <div hamurTreeItem value="b" disabled data-testid="b">
            <div hamurTreeItemContent><span hamurTreeItemText>B</span></div>
          </div>
        </div>
        <div hamurTreeRoot aria-label="Off" disabled readOnly data-testid="disabled">
          <div hamurTreeItem value="d" data-testid="d">
            <div hamurTreeItemContent><span hamurTreeItemText>D</span></div>
          </div>
        </div>
        <div hamurTreeRoot aria-label="Bound" [multiple]="multiple()" data-testid="bound">
          <div hamurTreeItem value="e">
            <div hamurTreeItemContent><span hamurTreeItemText>E</span></div>
          </div>
        </div>`,
    })
    class Host {
      multiple = multiple
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'tree')
    expect(root).toHaveAttribute('data-cascade')
    expect(root).toHaveAttribute('data-multiple')
    expect(root).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-multiple')
    multiple.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('data-multiple')
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('emits valueChange and expandedChange with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    const expands = vi.fn()
    @Component({
      imports: [Tree],
      template: `<div
        hamurTreeRoot
        aria-label="Files"
        [defaultValue]="'a'"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        (expandedChange)="expands($event.value, $event.details.reason)"
        data-testid="root"
      >
        <div hamurTreeItem value="a" data-testid="a">
          <div hamurTreeItemContent><span hamurTreeItemText>A</span></div>
        </div>
        <div hamurTreeItem value="b" data-testid="b">
          <div hamurTreeItemContent><span hamurTreeItemText>B</span></div>
          <div hamurTreeGroup>
            <div hamurTreeItem value="c">
              <div hamurTreeItemContent><span hamurTreeItemText>C</span></div>
            </div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      values = values
      expands = expands
      refuse = true
    }
    const { user, component } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('b'))
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toBe('b')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    expect(expands).toHaveBeenCalledTimes(1)
    expect(expands.mock.calls[0][0]).toEqual(['b'])
    expect(expands.mock.calls[0][1]).toBe('pointer')
    component.refuse = false
    screen.getByTestId('b').focus()
    await user.keyboard('{ArrowLeft}')
    await flush()
    expect(expands).toHaveBeenCalledTimes(2)
    expect(expands.mock.calls[1][0]).toEqual([])
    expect(expands.mock.calls[1][1]).toBe('keyboard')
    expect(screen.getByTestId('root').nextElementSibling).toHaveAttribute('role', 'status')
  })
})
