import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger } from '../src/collapsible'
import { flush, render, screen, waitFor } from './helpers'

describe('Collapsible smoke', () => {
  it('toggles uncontrolled, emits openChange and wires the ARIA and data attributes', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div
        hamurCollapsibleRoot
        data-testid="root"
        (openChange)="onChange($event.open, $event.details)"
      >
        <button hamurCollapsibleTrigger data-testid="trigger">Toggle</button>
        <div hamurCollapsiblePanel data-testid="panel">Content</div>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).not.toHaveAttribute('aria-controls')
    expect(trigger).not.toHaveAttribute('data-panel-open')
    expect(screen.getByTestId('root')).toHaveAttribute('data-closed')
    expect(screen.queryByTestId('panel')).toBe(null)

    await user.click(trigger)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(true)
    expect(onChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('data-panel-open')
    const panel = screen.getByTestId('panel')
    expect(panel).toHaveAttribute('data-open')
    expect(panel).not.toHaveAttribute('hidden')
    expect(trigger.getAttribute('aria-controls')).toBe(panel.getAttribute('id'))
    expect(screen.getByTestId('root')).toHaveAttribute('data-open')

    await user.click(trigger)
    await waitFor(() => {
      expect(screen.queryByTestId('panel')).toBe(null)
    })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('canceling keeps the state; controlled follows the input', async () => {
    const open = signal(false)
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot [open]="open()" (openChange)="$event.details.cancel()">
        <button hamurCollapsibleTrigger data-testid="trigger">Toggle</button>
        <div hamurCollapsiblePanel data-testid="panel">Content</div>
      </div>`,
    })
    class Host {
      open = open
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('panel')).toBe(null)
    open.set(true)
    await flush()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('panel')).toBeInTheDocument()
  })

  it('defaultOpen renders the panel; keepMounted keeps a closed panel hidden', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot defaultOpen>
          <div hamurCollapsiblePanel data-testid="open">Open</div>
        </div>
        <div hamurCollapsibleRoot>
          <div hamurCollapsiblePanel keepMounted data-testid="kept">Kept</div>
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('open')).toBeVisible()
    expect(screen.getByTestId('open')).toHaveAttribute('data-open')
    const kept = screen.getByTestId('kept')
    expect(kept).toHaveAttribute('hidden')
    expect(kept).toHaveAttribute('data-closed')
  })

  it('hiddenUntilFound keeps the panel with hidden="until-found" and warns for keepMounted false', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      @Component({
        imports: [CollapsibleRoot, CollapsiblePanel],
        template: `<div hamurCollapsibleRoot>
          <div hamurCollapsiblePanel hiddenUntilFound [keepMounted]="false" data-testid="panel">
            Content
          </div>
        </div>`,
      })
      class Host {}
      await render(Host)
      expect(screen.getByTestId('panel').getAttribute('hidden')).toBe('until-found')
      expect(warn).toHaveBeenCalledWith(
        'Base UI: The `keepMounted={false}` prop on `Collapsible.Panel` is ignored when `hiddenUntilFound` is enabled, since the panel must remain mounted while closed.',
      )
    } finally {
      warn.mockRestore()
    }
  })

  it('beforematch opens a hiddenUntilFound panel with the none reason', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [CollapsibleRoot, CollapsiblePanel],
      template: `<div
        hamurCollapsibleRoot
        (openChange)="onChange($event.open, $event.details.reason)"
      >
        <div hamurCollapsiblePanel hiddenUntilFound data-testid="panel">Content</div>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    await render(Host)
    screen.getByTestId('panel').dispatchEvent(new Event('beforematch', { bubbles: true }))
    await flush()
    expect(onChange).toHaveBeenCalledWith(true, 'none')
    expect(screen.getByTestId('panel')).toHaveAttribute('data-open')
  })

  it('a disabled root disables the trigger; an id on the panel is what aria-controls points at', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot disabled defaultOpen>
        <button hamurCollapsibleTrigger data-testid="trigger">Toggle</button>
        <div hamurCollapsiblePanel id="my-panel" data-testid="panel">Content</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toBeDisabled()
    expect(trigger).toHaveAttribute('data-disabled')
    expect(trigger).toHaveAttribute('aria-controls', 'my-panel')
    expect(screen.getByTestId('panel')).toHaveAttribute('id', 'my-panel')
    await user.click(trigger)
    expect(screen.getByTestId('panel')).toBeInTheDocument()
  })

  it('exposes the panel size as CSS variables', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot defaultOpen>
        <div hamurCollapsiblePanel data-testid="panel">Content</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const style = screen.getByTestId('panel').getAttribute('style') ?? ''
    expect(style).toContain('--collapsible-panel-height: auto')
    expect(style).toContain('--collapsible-panel-width: auto')
  })

  it('throws when a part is outside Collapsible.Root', async () => {
    @Component({
      imports: [CollapsibleTrigger],
      template: `<button hamurCollapsibleTrigger></button>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/CollapsibleRootContext is missing/)
  })
})
