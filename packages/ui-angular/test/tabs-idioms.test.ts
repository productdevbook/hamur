import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Tabs, injectTabsRootContext } from '../src/tabs'
import { render, screen } from './helpers'

describe('Tabs idioms', () => {
  it('moves with the vertical arrows in a vertical tab list', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot orientation="vertical" data-testid="root">
        <div hamurTabsList data-testid="list">
          <button hamurTabsTab value="a" data-testid="a">A</button>
          <button hamurTabsTab value="b" data-testid="b">B</button>
        </div>
        <div hamurTabsPanel value="a">PA</div>
        <div hamurTabsPanel value="b">PB</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-orientation', 'vertical')
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    @Component({
      imports: [Tabs, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurTabsRoot>
          <div hamurTabsList>
            <button hamurTabsTab value="a" data-testid="a">A</button>
            <button hamurTabsTab value="b" data-testid="b">B</button>
          </div>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('b')).toHaveFocus()
  })

  it('exposes the state through exportAs and applies className and styleFn', async () => {
    @Component({
      imports: [Tabs],
      template: `<div
        hamurTabsRoot
        #r="hamurTabsRoot"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <div hamurTabsList #l="hamurTabsList" [className]="cls" data-testid="list">
          <button hamurTabsTab value="a" #t="hamurTabsTab" [className]="tabCls" data-testid="a">
            {{ t.active() }}{{ t.tabId() ? 'id' : '' }}
          </button>
          <span hamurTabsIndicator [className]="cls" data-testid="indicator"></span>
        </div>
        <div hamurTabsPanel value="a" [className]="cls" data-testid="panel">PA</div>
        <span data-testid="state">{{ r.state().orientation }}{{ r.tabActivationDirection() }}</span>
      </div>`,
    })
    class Host {
      cls = (state: { orientation: string }) => `o-${state.orientation}`
      tabCls = (state: { active: boolean }) => (state.active ? 'on' : 'off')
      style = (state: { orientation: string }) => ({ '--o': state.orientation })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'o-horizontal')
    expect(root.style.getPropertyValue('--o')).toBe('horizontal')
    expect(screen.getByTestId('list')).toHaveClass('o-horizontal')
    expect(screen.getByTestId('a')).toHaveClass('on')
    expect(screen.getByTestId('a')).toHaveTextContent('trueid')
    expect(screen.getByTestId('panel')).toHaveClass('o-horizontal')
    expect(screen.getByTestId('state')).toHaveTextContent('horizontalnone')
  })

  it('wires aria-controls and aria-labelledby with the author ids', async () => {
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot>
        <div hamurTabsList>
          <button hamurTabsTab value="a" id="tab-a" data-testid="a">A</button>
          <button hamurTabsTab value="b" data-testid="b">B</button>
        </div>
        <div hamurTabsPanel value="a" data-testid="pa">PA</div>
        <div hamurTabsPanel value="b" keepMounted data-testid="pb">PB</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('id', 'tab-a')
    expect(screen.getByTestId('pa')).toHaveAttribute('aria-labelledby', 'tab-a')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-controls', screen.getByTestId('pa').id)
    expect(screen.getByTestId('b').id).not.toBe('')
    expect(screen.getByTestId('pb')).toHaveAttribute('aria-labelledby', screen.getByTestId('b').id)
  })

  it('throws the context errors for a tab outside a list and a part outside a root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot><button hamurTabsTab value="a">A</button></div>`,
    })
    class NoList {}
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsList></div>`,
    })
    class NoRoot {}
    try {
      await expect(render(NoList)).rejects.toThrow(
        'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
      )
      await expect(render(NoRoot)).rejects.toThrow(
        'Base UI: TabsRootContext is missing. Tabs parts must be placed within <Tabs.Root>.',
      )
    } finally {
      error.mockRestore()
    }
  })

  it('shows no panel for a null value and follows a controlled value', async () => {
    const value = signal<string | null>(null)
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot [value]="value()">
        <div hamurTabsList>
          <button hamurTabsTab value="a" data-testid="a">A</button>
          <button hamurTabsTab value="b" data-testid="b">B</button>
        </div>
        <div hamurTabsPanel value="a" data-testid="pa">PA</div>
        <div hamurTabsPanel value="b" data-testid="pb">PB</div>
      </div>`,
    })
    class Host {
      value = value
    }
    const { flush } = await render(Host)
    expect(screen.queryByTestId('pa')).toBe(null)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    value.set('b')
    await flush()
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('pb')).toBeVisible()
    expect(screen.queryByTestId('pa')).toBe(null)
  })

  it('shares the value and orientation through the root context hook', async () => {
    @Component({ selector: 'tabs-reader', template: '{{ text }}' })
    class Reader {
      private readonly context = injectTabsRootContext()
      get text() {
        return `${this.context.value()}-${this.context.orientation()}`
      }
    }
    @Component({
      imports: [Tabs, Reader],
      template: `<div hamurTabsRoot defaultValue="b" orientation="vertical">
        <div hamurTabsList>
          <button hamurTabsTab value="a">A</button>
          <button hamurTabsTab value="b">B</button>
        </div>
        <tabs-reader data-testid="reader" />
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('reader')).toHaveTextContent('b-vertical')
  })

  it('selects with a click and reports the none reason with an activation direction', async () => {
    const changes: any[] = []
    @Component({
      imports: [Tabs],
      template: `<div hamurTabsRoot (valueChange)="changes.push($event)">
        <div hamurTabsList>
          <button hamurTabsTab value="a" data-testid="a">A</button>
          <button hamurTabsTab value="b" data-testid="b">B</button>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    changes.length = 0
    await user.click(screen.getByTestId('b'))
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toBe('b')
    expect(changes[0].details.reason).toBe('none')
    expect(changes[0].details.activationDirection).toBeDefined()
  })
})
