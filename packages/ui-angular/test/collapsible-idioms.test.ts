import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger } from '../src/collapsible'
import type { CollapsibleRootState, CollapsiblePanelState } from '../src/collapsible'
import { flush, render, screen, waitFor } from './helpers'

describe('Collapsible idioms', () => {
  it('opens from defaultOpen and from a controlled open, telling the reason and the event', async () => {
    const onChange = vi.fn()
    const open = signal(true)
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div
        hamurCollapsibleRoot
        [open]="open()"
        (openChange)="onChange($event.open, $event.details)"
        data-testid="root"
      >
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        <div hamurCollapsiblePanel data-testid="panel">P</div>
      </div>`,
    })
    class Host {
      open = open
      onChange = onChange
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.getByTestId('root')).toHaveAttribute('data-open')
    await user.click(trigger)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(false)
    expect(onChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onChange.mock.calls[0][1].event.type).toBe('click')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    open.set(false)
    await flush()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByTestId('panel')).toBe(null))
  })

  it('keeps the state when the change is canceled, uncontrolled', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot (openChange)="$event.details.cancel()">
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        <div hamurCollapsiblePanel data-testid="panel">P</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('panel')).toBe(null)
  })

  it('marks the enter with data-starting-style and unmounts after the exit', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot data-testid="root">
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        <div hamurCollapsiblePanel data-testid="panel">P</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() =>
      expect(screen.getByTestId('panel')).not.toHaveAttribute('data-starting-style'),
    )
    expect(screen.getByTestId('panel')).toHaveAttribute('data-open')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.queryByTestId('panel')).toBe(null))
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-ending-style')
  })

  it('a static disabled on the trigger or the root stops the press; a bare keepMounted keeps the panel', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot data-testid="a">
          <button hamurCollapsibleTrigger disabled data-testid="ta">T</button>
          <div hamurCollapsiblePanel keepMounted data-testid="pa">P</div>
        </div>
        <div hamurCollapsibleRoot disabled data-testid="b">
          <button hamurCollapsibleTrigger data-testid="tb">T</button>
          <div hamurCollapsiblePanel keepMounted data-testid="pb">P</div>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    for (const id of ['ta', 'tb']) {
      expect(screen.getByTestId(id)).toBeDisabled()
      expect(screen.getByTestId(id)).toHaveAttribute('data-disabled')
      await user.click(screen.getByTestId(id))
    }
    expect(screen.getByTestId('pa')).toHaveAttribute('hidden')
    expect(screen.getByTestId('pb')).toHaveAttribute('hidden')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('a')).not.toHaveAttribute('data-disabled')
  })

  it('a non-native trigger is a button by role and Enter toggles it', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot>
        <span hamurCollapsibleTrigger [nativeButton]="false" data-testid="trigger">T</span>
        <div hamurCollapsiblePanel keepMounted data-testid="panel">P</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('role', 'button')
    expect(trigger).toHaveAttribute('tabindex', '0')
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('panel')).not.toHaveAttribute('hidden')
  })

  it('takes className and styleFn as functions of the state, and refs through exportAs', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<section
        hamurCollapsibleRoot
        #root="hamurCollapsibleRoot"
        defaultOpen
        [className]="rootClass"
        data-testid="root"
      >
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        <div
          hamurCollapsiblePanel
          #panel="hamurCollapsiblePanel"
          [className]="panelClass"
          [styleFn]="panelStyle"
          data-testid="panel"
        >
          P
        </div>
      </section>`,
    })
    class Host {
      rootRef = viewChild.required<CollapsibleRoot>('root')
      panelRef = viewChild.required<CollapsiblePanel>('panel')
      rootClass = (state: CollapsibleRootState) => (state.open ? 'is-open' : 'is-closed')
      panelClass = (state: CollapsiblePanelState) => `panel-${state.open}`
      panelStyle = (state: CollapsiblePanelState) => ({ color: state.open ? 'red' : 'blue' })
    }
    const { component, user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root.tagName).toBe('SECTION')
    expect(root).toHaveClass('is-open')
    const panel = screen.getByTestId('panel')
    expect(panel).toHaveClass('panel-true')
    expect(panel.style.color).toBe('red')
    expect(component.rootRef().state().open).toBe(true)
    expect(component.panelRef().state().open).toBe(true)
    await user.click(screen.getByTestId('trigger'))
    expect(root).toHaveClass('is-closed')
  })

  it('stops the keyframes of an initially open panel over an author animationName', async () => {
    @Component({
      imports: [CollapsibleRoot, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot defaultOpen>
        <div hamurCollapsiblePanel [styleFn]="style" data-testid="panel">P</div>
      </div>`,
    })
    class Host {
      style = () => ({ animationName: 'slide', color: 'red' })
    }
    await render(Host)
    const panel = screen.getByTestId('panel')
    expect(panel.style.animationName).toBe('none')
    expect(panel.style.color).toBe('red')
  })

  it('names the panel by an empty or a given id, and drops it when the panel leaves', async () => {
    const mounted = signal(true)
    const id = signal<string | undefined>('')
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div hamurCollapsibleRoot defaultOpen>
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        @if (mounted()) {
          <div hamurCollapsiblePanel [id]="id()" data-testid="panel">P</div>
        }
      </div>`,
    })
    class Host {
      mounted = mounted
      id = id
    }
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    const generated = screen.getByTestId('panel').id
    expect(generated).not.toBe('')
    expect(trigger).toHaveAttribute('aria-controls', generated)
    id.set('mine')
    await flush()
    expect(trigger).toHaveAttribute('aria-controls', 'mine')
    mounted.set(false)
    await flush()
    expect(trigger).not.toHaveAttribute('aria-controls')
    mounted.set(true)
    await flush()
    expect(trigger).toHaveAttribute('aria-controls', 'mine')
  })

  it('does not warn for hiddenUntilFound alone', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      @Component({
        imports: [CollapsibleRoot, CollapsiblePanel],
        template: `<div hamurCollapsibleRoot>
          <div hamurCollapsiblePanel hiddenUntilFound data-testid="a">A</div>
        </div>`,
      })
      class Unset {}
      await render(Unset)
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('keeps the Root members: setOpen, setMounted, panelId, defaultPanelId, setPanelIdState, onOpenChange, handleTrigger', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
      template: `<div
        hamurCollapsibleRoot
        #root="hamurCollapsibleRoot"
        (openChange)="onChange($event.open)"
      >
        <button hamurCollapsibleTrigger data-testid="trigger">T</button>
        <div hamurCollapsiblePanel data-testid="panel">P</div>
      </div>`,
    })
    class Host {
      root = viewChild.required<CollapsibleRoot>('root')
      onChange = onChange
    }
    const { component } = await render(Host)
    const root = component.root()
    expect(root.isOpen()).toBe(false)
    expect(root.mounted()).toBe(false)
    expect(root.panelId()).toBe(root.defaultPanelId)
    root.setOpen(true)
    await flush()
    expect(root.isOpen()).toBe(true)
    expect(root.mounted()).toBe(true)
    expect(screen.getByTestId('panel').id).toBe(root.panelId())
    root.handleTrigger(new Event('click'))
    await flush()
    expect(root.isOpen()).toBe(false)
    root.onOpenChange(true, { reason: 'none' } as never)
    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(typeof root.setMounted).toBe('function')
    expect(typeof root.setPanelIdState).toBe('function')
  })
})
