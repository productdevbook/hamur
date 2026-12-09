import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Toolbar } from '../src/toolbar'
import { render, screen } from './helpers'

describe('Toolbar idioms', () => {
  it('moves with the vertical arrows in a vertical toolbar and ignores the horizontal ones', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot orientation="vertical">
        <button hamurToolbarButton data-testid="a">A</button>
        <button hamurToolbarButton data-testid="b">B</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    @Component({
      imports: [Toolbar, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurToolbarRoot>
          <button hamurToolbarButton data-testid="a">A</button>
          <button hamurToolbarButton data-testid="b">B</button>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('b')).toHaveFocus()
  })

  it('exposes the state through exportAs and applies className and styleFn to every part', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div
        hamurToolbarRoot
        #r="hamurToolbarRoot"
        disabled
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <div hamurToolbarGroup [className]="cls" data-testid="group">
          <button hamurToolbarButton #b="hamurToolbarButton" [className]="cls" data-testid="button">
            {{ b.state().focusable }}{{ b.isDisabled() }}
          </button>
        </div>
        <input hamurToolbarInput [className]="cls" data-testid="input" />
        <a hamurToolbarLink [className]="cls" data-testid="link">L</a>
        <div hamurToolbarSeparator [className]="cls" data-testid="separator"></div>
        <span data-testid="state">{{ r.state().disabled }}</span>
      </div>`,
    })
    class Host {
      cls = (state: { orientation: string }) => `o-${state.orientation}`
      style = (state: { disabled: boolean }) => ({ '--d': state.disabled ? '1' : '0' })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'o-horizontal')
    expect(root.style.getPropertyValue('--d')).toBe('1')
    expect(screen.getByTestId('state')).toHaveTextContent('true')
    expect(screen.getByTestId('button')).toHaveTextContent('truetrue')
    for (const id of ['group', 'button', 'input', 'link']) {
      expect(screen.getByTestId(id)).toHaveClass('o-horizontal')
    }
    expect(screen.getByTestId('separator')).toHaveClass('o-vertical')
    expect(screen.getByTestId('group')).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
  })

  it('finds an item added later and one removed in the arrow order', async () => {
    const show = signal(false)
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <button hamurToolbarButton data-testid="a">A</button>
        @if (show()) {
          <button hamurToolbarButton data-testid="b">B</button>
        }
        <button hamurToolbarButton data-testid="c">C</button>
      </div>`,
    })
    class Host {
      show = show
    }
    const { user, flush } = await render(Host)
    show.set(true)
    await flush()
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    show.set(false)
    await flush()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('c')).toHaveFocus()
  })

  it('keeps the arrows working from a disabled but focusable button', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <button hamurToolbarButton data-testid="a">A</button>
        <button hamurToolbarButton disabled data-testid="b">B</button>
        <button hamurToolbarButton data-testid="c">C</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('b').focus()
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByTestId('a')).toHaveFocus()
  })

  it('disables the buttons and the input of a disabled group, not the links', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <div hamurToolbarGroup disabled>
          <button hamurToolbarButton data-testid="button">B</button>
          <input hamurToolbarInput data-testid="input" />
          <a hamurToolbarLink data-testid="link">L</a>
        </div>
        <button hamurToolbarButton data-testid="free">F</button>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('button')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('input')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('link')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('free')).not.toHaveAttribute('data-disabled')
  })
})
