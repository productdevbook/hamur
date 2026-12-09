import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Splitter } from '../src/splitter'
import type { SplitterRootActions } from '../src/splitter'
import { flush, render, screen } from './helpers'

describe('Splitter smoke', () => {
  it('sizes the panels, names the separator from its panel and resizes with keys and actionsRef', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const actionsRef: { current: SplitterRootActions | null } = { current: null }
    @Component({
      imports: [Splitter],
      template: `<div
        hamurSplitterRoot
        data-testid="root"
        [defaultValue]="{ nav: 30, main: 70 }"
        [actionsRef]="actionsRef"
        (valueChange)="onValueChange($event)"
        (valueCommitted)="onValueCommitted($event)"
        style="width: 1010px; height: 100px"
      >
        <div
          hamurSplitterPanel
          value="nav"
          aria-label="Navigation"
          data-testid="nav"
          [collapsible]="true"
          minSize="20"
        ></div>
        <div hamurSplitterSeparator style="flex: 0 0 10px"></div>
        <div hamurSplitterPanel value="main" aria-label="Main" data-testid="main"></div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
      onValueCommitted = onValueCommitted
      actionsRef = actionsRef
    }
    const { user } = await render(Host)
    await flush()

    const root = screen.getByTestId('root')
    const nav = screen.getByTestId('nav')
    expect(root.style.display).toBe('flex')
    expect(root).not.toHaveAttribute('role')
    expect(nav.style.flexGrow).toBe('30')
    expect(parseFloat(nav.style.minWidth)).toBe(0)
    expect(screen.getByTestId('main').style.flexGrow).toBe('70')

    const separator = screen.getByRole('separator', { name: 'Navigation' })
    expect(separator).toHaveAttribute('tabindex', '0')
    expect(separator).toHaveAttribute('aria-orientation', 'vertical')
    expect(separator).toHaveAttribute('aria-valuenow', '30')
    expect(separator).toHaveAttribute('aria-controls', nav.id)
    expect(onValueChange).not.toHaveBeenCalled()

    separator.focus()
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toEqual({ nav: 31, main: 69 })
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('keyboard')
    expect(onValueCommitted.mock.calls[0][0].value).toEqual({ nav: 31, main: 69 })
    expect(nav.style.flexGrow).toBe('31')
    expect(separator).toHaveAttribute('aria-valuenow', '31')

    await user.keyboard('{Enter}')
    await flush()
    expect(nav.style.flexGrow).toBe('0')
    expect(nav).toHaveAttribute('data-collapsed')
    expect(nav).toHaveAttribute('inert')

    actionsRef.current!.expand('nav')
    await flush()
    expect(nav.style.flexGrow).toBe('31')
    expect(nav).not.toHaveAttribute('inert')
    expect(onValueChange.mock.calls.at(-1)![0].details.reason).toBe('imperative-action')
  })
})
