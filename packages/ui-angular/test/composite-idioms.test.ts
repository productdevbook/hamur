import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Composite } from '../src/composite'
import type { CompositeMapEntry, CompositeRootHighlightedIndexChangeEvent } from '../src/composite'
import { DirectionProvider } from '../src/direction-provider'
import { flush, render, screen } from './helpers'

const ITEMS = `<div hamurCompositeItem data-testid="a">A</div>
  <div hamurCompositeItem data-testid="b">B</div>
  <div hamurCompositeItem data-testid="c">C</div>`

const root = () => screen.getByTestId('root')
const item = (id: string) => screen.getByTestId(id)
const tabStops = () =>
  Array.from(root().querySelectorAll('[tabindex="0"]')).map((element) =>
    element.getAttribute('data-testid'),
  )

describe('Composite idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        #r="hamurCompositeRoot"
        orientation="vertical"
        data-testid="root"
      >
        <div hamurCompositeItem #i="hamurCompositeItem" disabled [focusableWhenDisabled]="false">
          A
        </div>
        <output data-testid="out"
          >{{ r.state().orientation }}|{{ r.resolvedOrientation() }}|{{ i.state().disabled }}|{{
            i.state().focusable
          }}|{{ i.state().orientation }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('vertical|vertical|true|false|vertical')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Composite, NgClass],
      template: `<div
        hamurCompositeRoot
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div
          hamurCompositeItem
          class="item"
          [style.color]="color()"
          [attr.data-bound]="color()"
          data-testid="a"
        >
          A
        </div>
        <div hamurCompositeItem data-testid="b">B</div>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b', 'c')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(item('a')).toHaveClass('item')
    expect(item('a')).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(item('a').style.color).toBe('blue')
    expect(root()).toHaveClass('a', 'b', 'c')
  })

  it('applies className and styleFn as functions of the state on the Root and the Items', async () => {
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        orientation="both"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div
          hamurCompositeItem
          disabled
          [className]="itemClass"
          [styleFn]="itemStyle"
          data-testid="a"
        >
          A
        </div>
        <div hamurCompositeItem [className]="itemClass" data-testid="b">B</div>
      </div>`,
    })
    class Host {
      rootClass = (state: { orientation: string }) => `o-${state.orientation}`
      rootStyle = (state: { orientation: string }) => ({ '--o': state.orientation })
      itemClass = (state: { disabled: boolean }) => `d-${state.disabled}`
      itemStyle = (state: { focusable: boolean }) => ({ '--f': state.focusable ? '1' : '0' })
    }
    await render(Host)
    expect(root()).toHaveClass('own', 'o-both')
    expect(root().style.getPropertyValue('--o')).toBe('both')
    expect(item('a')).toHaveClass('d-true')
    expect(item('a').style.getPropertyValue('--f')).toBe('1')
    expect(item('b')).toHaveClass('d-false')
  })

  it('writes the orientation and the item attributes', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot orientation="vertical" data-testid="root">
        <div hamurCompositeItem disabled data-testid="a">A</div>
        <div hamurCompositeItem data-testid="b">B</div>
        <div hamurCompositeItem disabled [focusableWhenDisabled]="false" data-testid="c">C</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(root()).toHaveAttribute('data-orientation', 'vertical')
    expect(item('a')).toHaveAttribute('aria-disabled', 'true')
    expect(item('a')).toHaveAttribute('data-disabled')
    expect(item('a')).toHaveAttribute('data-focusable')
    expect(item('a')).toHaveAttribute('data-orientation', 'vertical')
    expect(item('b')).not.toHaveAttribute('aria-disabled')
    expect(item('b')).not.toHaveAttribute('data-disabled')
    expect(item('c')).toHaveAttribute('aria-disabled', 'true')
    expect(item('c')).not.toHaveAttribute('data-focusable')
  })

  it('gives one tab stop and moves it with the arrow keys', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot data-testid="root">${ITEMS}</div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(tabStops()).toEqual(['a'])
    await user.tab()
    expect(item('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(item('b')).toHaveFocus()
    expect(tabStops()).toEqual(['b'])
    await user.keyboard('{ArrowLeft}')
    expect(item('a')).toHaveFocus()
  })

  it('wraps with loopFocus, and the Home and End keys go to the ends unless disabled', async () => {
    const homeEnd = signal(true)
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        loopFocus
        [enableHomeAndEndKeys]="homeEnd()"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      homeEnd = homeEnd
    }
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(item('c')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(item('a')).toHaveFocus()
    await user.keyboard('{End}')
    expect(item('c')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(item('a')).toHaveFocus()
    homeEnd.set(false)
    await flush()
    await user.keyboard('{End}')
    expect(item('a')).toHaveFocus()
  })

  it('stops at the ends without loopFocus', async () => {
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        [loopFocus]="false"
        [highlightedIndex]="2"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    item('c').focus()
    await user.keyboard('{ArrowRight}')
    expect(item('c')).toHaveFocus()
  })

  it('lets onLoop choose the index a wrap lands on', async () => {
    const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, _next: number) => 1)
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot loopFocus [onLoop]="onLoop" data-testid="root">
        ${ITEMS}
      </div>`,
    })
    class Host {
      onLoop = onLoop
    }
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(onLoop).toHaveBeenCalledTimes(1)
    expect(onLoop.mock.calls[0]!.slice(1)).toEqual([0, 2])
    expect(item('b')).toHaveFocus()
  })

  it('uses the vertical arrows in a vertical composite and all four with both', async () => {
    const orientation = signal<'vertical' | 'both'>('vertical')
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot [orientation]="orientation()" data-testid="root">
        ${ITEMS}
      </div>`,
    })
    class Host {
      orientation = orientation
    }
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(item('a')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(item('b')).toHaveFocus()
    orientation.set('both')
    await flush()
    await user.keyboard('{ArrowRight}')
    expect(item('c')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(item('b')).toHaveFocus()
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    @Component({
      imports: [Composite, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurCompositeRoot data-testid="root">${ITEMS}</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(item('b')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(item('a')).toHaveFocus()
  })

  it('skips disabled items that are not focusable, and visits those that are', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot data-testid="root">
        <div hamurCompositeItem data-testid="a">A</div>
        <div hamurCompositeItem disabled [focusableWhenDisabled]="false" data-testid="b">B</div>
        <div hamurCompositeItem disabled data-testid="c">C</div>
        <div hamurCompositeItem data-testid="d">D</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(item('c')).toHaveFocus()
    expect(item('b')).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{ArrowRight}')
    expect(item('d')).toHaveFocus()
  })

  it('skips the items of disabledIndices instead of the derived ones', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot [disabledIndices]="[1]" data-testid="root">${ITEMS}</div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(item('c')).toHaveFocus()
  })

  it('starts the tab stop at defaultHighlightedIndex', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot [defaultHighlightedIndex]="2" data-testid="root">
        ${ITEMS}
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(tabStops()).toEqual(['c'])
  })

  it('controls the tab stop with highlightedIndex and reports the change before it moves', async () => {
    const onChange = vi.fn()
    const index = signal(1)
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        [highlightedIndex]="index()"
        (highlightedIndexChange)="onChange($event)"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      index = index
      onChange = (event: CompositeRootHighlightedIndexChangeEvent) => {
        onChange(event.index, event.details.reason)
      }
    }
    const { user } = await render(Host)
    expect(tabStops()).toEqual(['b'])
    item('b').focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith(2, 'keyboard')
    expect(tabStops()).toEqual(['b'])
    index.set(2)
    await flush()
    expect(tabStops()).toEqual(['c'])
  })

  it('keeps the tab stop when the change is canceled', async () => {
    @Component({
      imports: [Composite],
      template: `<div
        hamurCompositeRoot
        (highlightedIndexChange)="cancel($event)"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      cancel = (event: CompositeRootHighlightedIndexChangeEvent) => event.details.cancel()
    }
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(tabStops()).toEqual(['a'])
  })

  it('moves by rows and columns in a grid of cols', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot orientation="both" [cols]="2" data-testid="root">
        <div hamurCompositeItem data-testid="a">A</div>
        <div hamurCompositeItem data-testid="b">B</div>
        <div hamurCompositeItem data-testid="c">C</div>
        <div hamurCompositeItem data-testid="d">D</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(item('c')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(item('d')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(item('b')).toHaveFocus()
  })

  it('matches typeahead against the text of the item, or its label', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot typeahead data-testid="root">
        <div hamurCompositeItem data-testid="a">Apple</div>
        <div hamurCompositeItem data-testid="b" label="Zebra">Banana</div>
        <div hamurCompositeItem data-testid="c">Cherry</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('z')
    expect(item('b')).toHaveFocus()
  })

  it('matches typeahead against the text of an item without a label', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot typeahead data-testid="root">
        <div hamurCompositeItem data-testid="a">Apple</div>
        <div hamurCompositeItem data-testid="b" label="Zebra">Banana</div>
        <div hamurCompositeItem data-testid="c">Cherry</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('c')
    expect(item('c')).toHaveFocus()
  })

  it('emits the registered items in DOM order through mapChange, with their metadata', async () => {
    const onMap = vi.fn()
    const items = signal(['a', 'b'])
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot (mapChange)="onMap($event)" data-testid="root">
        @for (id of items(); track id) {
          <div hamurCompositeItem [metadata]="id" [attr.data-testid]="id">{{ id }}</div>
        }
      </div>`,
    })
    class Host {
      items = items
      onMap = (map: Map<Element, CompositeMapEntry<unknown>>) => onMap(map)
    }
    await render(Host)
    await vi.waitFor(() => expect(onMap).toHaveBeenCalled())
    const last = () =>
      (Array.from(onMap.mock.calls.at(-1)![0].values()) as CompositeMapEntry<any>[]).map(
        (entry) => entry.metadata,
      )
    expect(last()).toEqual(['a', 'b'])
    items.set(['a', 'x', 'b'])
    await flush()
    await vi.waitFor(() => expect(last()).toEqual(['a', 'x', 'b']))
  })

  it('takes the position of an item from its index when it differs from the DOM order', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot data-testid="root">
        <div hamurCompositeItem [index]="1" data-testid="a">A</div>
        <div hamurCompositeItem [index]="0" data-testid="b">B</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(tabStops()).toEqual(['b'])
  })

  it('keeps the arrow keys working for items added later', async () => {
    const items = signal(['a'])
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot data-testid="root">
        @for (id of items(); track id) {
          <div hamurCompositeItem [attr.data-testid]="id">{{ id }}</div>
        }
      </div>`,
    })
    class Host {
      items = items
    }
    const { user } = await render(Host)
    items.set(['a', 'b', 'c'])
    await flush()
    await user.tab()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(item('c')).toHaveFocus()
  })

  it('does not scroll the caret away in a field: the arrows move inside it', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeRoot data-testid="root">
        <input hamurCompositeItem data-testid="a" value="abc" />
        <input hamurCompositeItem data-testid="b" value="def" />
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const first = item('a') as HTMLInputElement
    first.focus()
    first.setSelectionRange(1, 1)
    await user.keyboard('{ArrowRight}')
    expect(first).toHaveFocus()
  })

  it('throws for an Item outside a Root', async () => {
    @Component({
      imports: [Composite],
      template: `<div hamurCompositeItem>A</div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/CompositeRootContext is missing/)
  })
})
