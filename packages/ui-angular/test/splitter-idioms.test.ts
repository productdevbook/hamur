import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Splitter } from '../src/splitter'
import type { SplitterValue } from '@hamur/ui-core'
import type { SplitterRootActions } from '../src/splitter'

interface SplitterEmitted {
  value: SplitterValue
  details: { reason: string; cancel(): void }
}
import { flush, render, screen } from './helpers'

const SIZE = 'style="width: 1010px; height: 100px"'
const root = () => screen.getByTestId('root')
const panel = (id: string) => screen.getByTestId(id)

const TWO = `<div hamurSplitterPanel value="a" aria-label="Alpha" data-testid="a"></div>
  <div hamurSplitterSeparator data-testid="sep" style="flex: 0 0 10px"></div>
  <div hamurSplitterPanel value="b" aria-label="Beta" data-testid="b"></div>`

describe('Splitter idioms', () => {
  it('exposes the Root through exportAs with its state', async () => {
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        #r="hamurSplitterRoot"
        [defaultValue]="{ a: 40, b: 60 }"
        orientation="vertical"
        disabled
        ${SIZE}
      >
        <div hamurSplitterPanel value="a" collapsible></div>
        <div hamurSplitterSeparator></div>
        <div hamurSplitterPanel value="b"></div>
        <output data-testid="out"
          >{{ r.state().orientation }}|{{ r.state().dragging }}|{{ r.state().disabled }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('vertical|false|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes, styles and ids', async () => {
    const color = signal('red')
    @Component({
      imports: [Splitter, NgClass],
      template: `<div
        hamurSplitterRoot
        [defaultValue]="{ a: 50, b: 50 }"
        class="r"
        [class.rb]="true"
        [ngClass]="{ rc: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div
          hamurSplitterPanel
          value="a"
          id="alpha"
          class="p"
          [attr.data-bound]="color()"
          data-testid="a"
        ></div>
        <div
          hamurSplitterSeparator
          class="s"
          [attr.data-bound]="color()"
          [style.color]="color()"
          data-testid="sep"
        ></div>
        <div hamurSplitterPanel value="b" data-testid="b"></div>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(root()).toHaveClass('r', 'rb', 'rc')
    expect(root().style.color).toBe('red')
    expect(root().style.display).toBe('flex')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(panel('a')).toHaveAttribute('id', 'alpha')
    expect(panel('a')).toHaveClass('p')
    expect(panel('a')).toHaveAttribute('data-bound', 'red')
    expect(panel('b')).toHaveAttribute('id')
    expect(panel('b').id).not.toBe('')
    expect(screen.getByTestId('sep')).toHaveClass('s')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root().style.display).toBe('flex')
    expect(screen.getByTestId('sep').style.color).toBe('blue')
    expect(screen.getByTestId('sep')).toHaveAttribute('data-bound', 'blue')
    expect(panel('a')).toHaveAttribute('data-bound', 'blue')
  })

  it('applies className and styleFn as functions of the state on every part', async () => {
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        [defaultValue]="{ a: 50, b: 50 }"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div
          hamurSplitterPanel
          value="a"
          [className]="panelClass"
          [styleFn]="panelStyle"
          data-testid="a"
        ></div>
        <div
          hamurSplitterSeparator
          [className]="separatorClass"
          [styleFn]="separatorStyle"
          data-testid="sep"
        ></div>
        <div hamurSplitterPanel value="b" data-testid="b"></div>
      </div>`,
    })
    class Host {
      rootClass = (state: { orientation: string }) => `o-${state.orientation}`
      rootStyle = (state: { disabled: boolean }) => ({ '--d': state.disabled ? '1' : '0' })
      panelClass = (state: { size: number }) => `size-${state.size}`
      panelStyle = (state: { collapsed: boolean }) => ({ '--c': state.collapsed ? '1' : '0' })
      separatorClass = (state: { orientation: string }) => `sep-${state.orientation}`
      separatorStyle = (state: { atMin: boolean }) => ({ '--min': state.atMin ? '1' : '0' })
    }
    await render(Host)
    expect(root()).toHaveClass('own', 'o-horizontal')
    expect(root().style.getPropertyValue('--d')).toBe('0')
    expect(panel('a')).toHaveClass('size-50')
    expect(panel('a').style.getPropertyValue('--c')).toBe('0')
    expect(screen.getByTestId('sep')).toHaveClass('sep-vertical')
    expect(screen.getByTestId('sep').style.getPropertyValue('--min')).toBe('0')
  })

  it('lays out on the orientation axis and names the separator from the panel it reports', async () => {
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        orientation="vertical"
        [defaultValue]="{ a: 25, b: 75 }"
        data-testid="root"
        ${SIZE}
      >
        ${TWO}
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(root().style.flexDirection).toBe('column')
    expect(root()).toHaveAttribute('data-orientation', 'vertical')
    expect(panel('a').style.flexGrow).toBe('25')
    const separator = screen.getByRole('separator', { name: 'Alpha' })
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal')
    expect(separator).toHaveAttribute('aria-valuenow', '25')
    expect(separator).toHaveAttribute('data-orientation', 'horizontal')
    expect(separator).toHaveAttribute('aria-controls', panel('a').id)
  })

  it('names the separator from the panel after it with primaryPanel after, and by its own aria-label', async () => {
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        [defaultValue]="{ a: 30, b: 70 }"
        data-testid="root"
        ${SIZE}
      >
        <div hamurSplitterPanel value="a" aria-label="Alpha" data-testid="a"></div>
        <div hamurSplitterSeparator primaryPanel="after" data-testid="sep"></div>
        <div hamurSplitterPanel value="b" aria-label="Beta" data-testid="b"></div>
        <div hamurSplitterSeparator aria-label="Own name" data-testid="own"></div>
        <div hamurSplitterPanel value="c" aria-label="Gamma" data-testid="c"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('sep')).toHaveAttribute('aria-label', 'Beta')
    expect(screen.getByTestId('sep')).toHaveAttribute('aria-controls', panel('b').id)
    expect(screen.getByTestId('own')).toHaveAttribute('aria-label', 'Own name')
  })

  it('takes the name of a separator from aria-labelledby of its panel', async () => {
    @Component({
      imports: [Splitter],
      template: `<span id="heading">Heading</span>
        <div hamurSplitterRoot [defaultValue]="{ a: 50, b: 50 }" data-testid="root" ${SIZE}>
          <div hamurSplitterPanel value="a" aria-labelledby="heading" data-testid="a"></div>
          <div hamurSplitterSeparator data-testid="sep"></div>
          <div hamurSplitterPanel value="b" aria-label="Beta" data-testid="b"></div>
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('sep')).toHaveAttribute('aria-labelledby', 'heading')
    expect(screen.getByTestId('sep')).not.toHaveAttribute('aria-label')
  })

  it('sizes the panels from the controlled value and the controlled value alone', async () => {
    const onChange = vi.fn()
    const value = signal<Record<string, number>>({ a: 20, b: 80 })
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        [value]="value()"
        (valueChange)="onChange($event)"
        data-testid="root"
        ${SIZE}
      >
        ${TWO}
      </div>`,
    })
    class Host {
      value = value
      onChange = (event: SplitterEmitted) => onChange(event.value, event.details.reason)
    }
    const { user } = await render(Host)
    expect(panel('a').style.flexGrow).toBe('20')
    screen.getByTestId('sep').focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith({ a: 21, b: 79 }, 'keyboard')
    expect(panel('a').style.flexGrow).toBe('20')
    value.set({ a: 40, b: 60 })
    await flush()
    expect(panel('a').style.flexGrow).toBe('40')
    expect(screen.getByTestId('sep')).toHaveAttribute('aria-valuenow', '40')
  })

  it('keeps the previous layout when the change is canceled, and moves by step and largeStep', async () => {
    const cancel = signal(true)
    const onChange = vi.fn()
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        [defaultValue]="{ a: 50, b: 50 }"
        step="5"
        [largeStep]="20"
        (valueChange)="onChange($event)"
        data-testid="root"
        ${SIZE}
      >
        ${TWO}
      </div>`,
    })
    class Host {
      onChange = (event: SplitterEmitted) => {
        onChange(event.value)
        if (cancel()) {
          event.details.cancel()
        }
      }
    }
    const { user } = await render(Host)
    screen.getByTestId('sep').focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith({ a: 55, b: 45 })
    expect(panel('a').style.flexGrow).toBe('50')
    cancel.set(false)
    await user.keyboard('{ArrowRight}')
    expect(panel('a').style.flexGrow).toBe('55')
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(panel('a').style.flexGrow).toBe('35')
  })

  it('moves the other way with the arrows in a right-to-left direction', async () => {
    @Component({
      imports: [Splitter, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurSplitterRoot [defaultValue]="{ a: 50, b: 50 }" data-testid="root" ${SIZE}>
          ${TWO}
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('sep').focus()
    await user.keyboard('{ArrowLeft}')
    expect(panel('a').style.flexGrow).toBe('51')
  })

  it('does not resize a disabled splitter, or the separator of a disabled one, by keys', async () => {
    @Component({
      imports: [Splitter],
      template: `<div
          hamurSplitterRoot
          [defaultValue]="{ a: 50, b: 50 }"
          disabled
          data-testid="root"
          ${SIZE}
        >
          ${TWO}
        </div>
        <div hamurSplitterRoot [defaultValue]="{ c: 50, d: 50 }" data-testid="root2" ${SIZE}>
          <div hamurSplitterPanel value="c" aria-label="C" data-testid="c"></div>
          <div hamurSplitterSeparator disabled data-testid="sep2"></div>
          <div hamurSplitterPanel value="d" aria-label="D"></div>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(root()).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('sep')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('sep2')).toHaveAttribute('data-disabled')
    screen.getByTestId('sep').focus()
    await user.keyboard('{ArrowRight}')
    expect(panel('a').style.flexGrow).toBe('50')
    screen.getByTestId('sep2').focus()
    await user.keyboard('{ArrowRight}')
    expect(panel('c').style.flexGrow).toBe('50')
  })

  it('collapses with Enter, and collapse, expand, resize and reset of actionsRef', async () => {
    const actionsRef: { current: SplitterRootActions | null } = { current: null }
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        [defaultValue]="{ a: 30, b: 70 }"
        [actionsRef]="actionsRef"
        data-testid="root"
        ${SIZE}
      >
        <div hamurSplitterPanel value="a" collapsible minSize="20" data-testid="a"></div>
        <div hamurSplitterSeparator aria-label="Resize"></div>
        <div hamurSplitterPanel value="b" data-testid="b"></div>
      </div>`,
    })
    class Host {
      actionsRef = actionsRef
    }
    await render(Host)
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current!.collapse('a')
    await flush()
    expect(panel('a').style.flexGrow).toBe('0')
    expect(panel('a')).toHaveAttribute('data-collapsed')
    expect(panel('a')).toHaveAttribute('inert')
    actionsRef.current!.expand('a')
    await flush()
    expect(panel('a').style.flexGrow).toBe('30')
    actionsRef.current!.resize('a', 45)
    await flush()
    expect(panel('a').style.flexGrow).toBe('45')
    actionsRef.current!.reset()
    await flush()
    expect(panel('a').style.flexGrow).toBe('30')
  })

  it('sizes the panels without a size by what is left, and a px defaultSize as a size', async () => {
    @Component({
      imports: [Splitter],
      template: `<div hamurSplitterRoot data-testid="root" ${SIZE}>
        <div hamurSplitterPanel value="a" [defaultSize]="30" aria-label="A" data-testid="a"></div>
        <div hamurSplitterSeparator></div>
        <div hamurSplitterPanel value="b" aria-label="B" data-testid="b"></div>
        <div hamurSplitterSeparator></div>
        <div hamurSplitterPanel value="c" aria-label="C" data-testid="c"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(parseFloat(panel('a').style.flexGrow)).toBeCloseTo(30, 3)
    expect(parseFloat(panel('b').style.flexGrow)).toBeCloseTo(35, 3)
    expect(parseFloat(panel('c').style.flexGrow)).toBeCloseTo(35, 3)
  })

  it('adds and removes panels with the template', async () => {
    const show = signal(true)
    @Component({
      imports: [Splitter],
      template: `<div hamurSplitterRoot data-testid="root" ${SIZE}>
        <div hamurSplitterPanel value="a" aria-label="A" data-testid="a"></div>
        @if (show()) {
          <div hamurSplitterSeparator data-testid="sep"></div>
          <div hamurSplitterPanel value="b" aria-label="B" data-testid="b"></div>
        }
      </div>`,
    })
    class Host {
      show = show
    }
    await render(Host)
    await flush()
    expect(screen.getByTestId('sep')).toHaveAttribute('role', 'separator')
    expect(parseFloat(panel('a').style.flexGrow)).toBeCloseTo(50, 3)
    show.set(false)
    await flush()
    expect(screen.queryByTestId('sep')).toBeNull()
    expect(parseFloat(panel('a').style.flexGrow)).toBeCloseTo(100, 3)
  })

  it('throws for a part outside a Root', async () => {
    @Component({
      imports: [Splitter],
      template: `<div hamurSplitterPanel value="a"></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/SplitterRootContext is missing/)
  })
})
