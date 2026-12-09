import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Accordion, injectAccordionItemContext, injectAccordionRootContext } from '../src/accordion'
import { render, screen } from './helpers'

describe('Accordion idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn to every part', async () => {
    @Component({
      imports: [Accordion],
      template: `<div
        hamurAccordionRoot
        #r="hamurAccordionRoot"
        orientation="horizontal"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <div
          hamurAccordionItem
          value="a"
          #i="hamurAccordionItem"
          [className]="cls"
          data-testid="item"
        >
          <h3 hamurAccordionHeader [className]="cls" data-testid="header">
            <button hamurAccordionTrigger [className]="cls" data-testid="trigger">T</button>
          </h3>
          <div hamurAccordionPanel [className]="cls" data-testid="panel">P</div>
          <span data-testid="state"
            >{{ r.state().orientation }}{{ i.isOpen() }}{{ i.isDisabled() }}</span
          >
        </div>
      </div>`,
    })
    class Host {
      cls = (state: { orientation?: string }) => `o-${state.orientation}`
      style = (state: { orientation?: string }) => ({ '--o': state.orientation })
    }
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'o-horizontal')
    expect(root.style.getPropertyValue('--o')).toBe('horizontal')
    expect(root).toHaveAttribute('data-orientation', 'horizontal')
    for (const id of ['item', 'header', 'trigger']) {
      expect(screen.getByTestId(id)).toHaveClass('o-horizontal')
      expect(screen.getByTestId(id)).toHaveAttribute('data-index', '0')
    }
    expect(screen.getByTestId('state')).toHaveTextContent('horizontalfalsefalse')
    await user.click(screen.getByTestId('trigger'))
    expect(screen.getByTestId('state')).toHaveTextContent('horizontaltruefalse')
    expect(screen.getByTestId('item')).toHaveAttribute('data-open')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-panel-open')
    expect(screen.getByTestId('panel')).toHaveClass('o-horizontal')
  })

  it('numbers the items with data-index, also for one added later', async () => {
    const show = signal(false)
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionRoot>
        <div hamurAccordionItem value="a" data-testid="a"><div hamurAccordionPanel>A</div></div>
        @if (show()) {
          <div hamurAccordionItem value="b" data-testid="b"><div hamurAccordionPanel>B</div></div>
        }
        <div hamurAccordionItem value="c" data-testid="c"><div hamurAccordionPanel>C</div></div>
      </div>`,
    })
    class Host {
      show = show
    }
    const { flush } = await render(Host)
    expect(screen.getByTestId('c')).toHaveAttribute('data-index', '1')
    show.set(true)
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0')
    expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1')
    expect(screen.getByTestId('c')).toHaveAttribute('data-index', '2')
  })

  it('reports the item change and the root change with the same details, and a cancel in the item keeps both', async () => {
    const calls: string[] = []
    @Component({
      imports: [Accordion],
      template: `<div
        hamurAccordionRoot
        (valueChange)="calls.push('root:' + $event.details.reason)"
      >
        <div
          hamurAccordionItem
          value="a"
          (openChange)="calls.push('item:' + $event.open); $event.details.cancel()"
        >
          <button hamurAccordionTrigger data-testid="a">A</button>
          <div hamurAccordionPanel>PA</div>
        </div>
        <div hamurAccordionItem value="b" (openChange)="calls.push('item-b:' + $event.open)">
          <button hamurAccordionTrigger data-testid="b">B</button>
          <div hamurAccordionPanel>PB</div>
        </div>
      </div>`,
    })
    class Host {
      calls = calls
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('a'))
    expect(calls).toEqual(['item:true'])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getByTestId('b'))
    expect(calls).toEqual(['item:true', 'item-b:true', 'root:trigger-press'])
    expect(screen.getByTestId('b')).toHaveAttribute('aria-expanded', 'true')
  })

  it('uses the author ids on the trigger and the panel, and generated ones otherwise', async () => {
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionRoot [defaultValue]="['a']">
        <div hamurAccordionItem value="a">
          <button hamurAccordionTrigger id="trigger-a" data-testid="ta">A</button>
          <div hamurAccordionPanel data-testid="pa">PA</div>
        </div>
        <div hamurAccordionItem value="b">
          <button hamurAccordionTrigger data-testid="tb">B</button>
          <div hamurAccordionPanel id="panel-b" keepMounted data-testid="pb">PB</div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('ta')).toHaveAttribute('id', 'trigger-a')
    expect(screen.getByTestId('pa')).toHaveAttribute('aria-labelledby', 'trigger-a')
    expect(screen.getByTestId('ta')).toHaveAttribute('aria-controls', screen.getByTestId('pa').id)
    expect(screen.getByTestId('pb')).toHaveAttribute('id', 'panel-b')
    expect(screen.getByTestId('pb')).toHaveAttribute('aria-labelledby', screen.getByTestId('tb').id)
    expect(screen.getByTestId('tb')).not.toHaveAttribute('aria-controls')
  })

  it('shares the root and item state through the context hooks', async () => {
    @Component({ selector: 'accordion-reader', template: '{{ text }}' })
    class Reader {
      private readonly root = injectAccordionRootContext()
      private readonly item = injectAccordionItemContext()
      get text() {
        return `${this.root.value().join(',')}-${this.item.open()}-${this.root.disabled()}`
      }
    }
    @Component({
      imports: [Accordion, Reader],
      template: `<div hamurAccordionRoot [defaultValue]="['a']">
        <div hamurAccordionItem value="a">
          <accordion-reader data-testid="reader" />
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('reader')).toHaveTextContent('a-true-false')
  })

  it('follows a controlled value and accepts orientation and loopFocus without effect on keys', async () => {
    const value = signal<string[]>(['b'])
    @Component({
      imports: [Accordion],
      template: `<div
        hamurAccordionRoot
        [value]="value()"
        orientation="vertical"
        [loopFocus]="false"
      >
        <div hamurAccordionItem value="a">
          <button hamurAccordionTrigger data-testid="a">A</button>
          <div hamurAccordionPanel>PA</div>
        </div>
        <div hamurAccordionItem value="b">
          <button hamurAccordionTrigger data-testid="b">B</button>
          <div hamurAccordionPanel>PB</div>
        </div>
      </div>`,
    })
    class Host {
      value = value
    }
    const { user, flush } = await render(Host)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-expanded', 'true')
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('a')).toHaveFocus()
    value.set(['a'])
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-expanded', 'false')
  })
})
