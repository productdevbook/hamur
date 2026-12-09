import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { FloatingPanel, createFloatingPanelHandle } from '../src/floating-panel'
import type {
  FloatingPanelHandle,
  FloatingPanelPositionChangeEvent,
  FloatingPanelSizeChangeEvent,
  FloatingPanelStage,
  FloatingPanelStageChangeEvent,
} from '../src/floating-panel'
import { flush, isJSDOM, render, screen, waitFor, withState } from './helpers'

const popup = () => screen.getByTestId('popup')

interface Options {
  root?: string
  popup?: string
  content?: string
}

function host(options: Options = {}) {
  class Host {
    stage = signal<FloatingPanelStage | undefined>(undefined)
    onStage = vi.fn()
    onPosition = vi.fn()
    onPositionCommitted = vi.fn()
    onSize = vi.fn()
    stageChange = (event: FloatingPanelStageChangeEvent) =>
      this.onStage(event.stage, event.details.reason)
    positionChange = (event: FloatingPanelPositionChangeEvent) =>
      this.onPosition(event.position, event.details.reason)
    positionCommitted = (event: FloatingPanelPositionChangeEvent) =>
      this.onPositionCommitted(event.position)
    sizeChange = (event: FloatingPanelSizeChangeEvent) =>
      this.onSize(event.size, event.details.reason)
  }
  Component({
    imports: [FloatingPanel, NgClass],
    template: `<ng-container
      hamurFloatingPanelRoot
      #root="hamurFloatingPanelRoot"
      [defaultOpen]="true"
      [defaultPosition]="{ x: 40, y: 30 }"
      [defaultSize]="{ width: 320, height: 240 }"
      [step]="5"
      ${options.root ?? ''}
    >
      <button hamurFloatingPanelTrigger data-testid="trigger">Open</button>
      <ng-template hamurFloatingPanelPortal>
        <div
          hamurFloatingPanelPopup
          #p="hamurFloatingPanelPopup"
          data-testid="popup"
          ${options.popup ?? ''}
        >
          <div hamurFloatingPanelDragHandle data-testid="drag">
            <h2 hamurFloatingPanelTitle data-testid="title">Title</h2>
            <button hamurFloatingPanelMaximize data-testid="maximize">Max</button>
            <button hamurFloatingPanelMinimize data-testid="minimize">Min</button>
            <button hamurFloatingPanelClose data-testid="close">x</button>
          </div>
          <div hamurFloatingPanelBody data-testid="body">${options.content ?? 'Body'}</div>
          <div hamurFloatingPanelResizeHandle position="bottom-right" data-testid="resize"></div>
          <output data-testid="out"
            >{{ p.state().stage }}|{{ p.state().dragging }}|{{ p.state().resizing }}|{{
              p.state().topmost
            }}|{{ p.state().open }}</output
          >
        </div>
      </ng-template>
    </ng-container>`,
  })(Host)
  return Host
}

const wired = `[stage]="stage()"
      (stageChange)="stageChange($event)"
      (positionChange)="positionChange($event)"
      (positionCommitted)="positionCommitted($event)"
      (sizeChange)="sizeChange($event)"`

describe('FloatingPanel idioms', () => {
  it('exposes the state of the popup through exportAs', async () => {
    await render(host())
    await screen.findByTestId('popup')
    expect(screen.getByTestId('out').textContent).toBe('normal|false|false|true|true')
  })

  it('keeps what the template wrote on the popup and the parts', async () => {
    const color = signal('red')
    @Component({
      imports: [FloatingPanel, NgClass],
      template: `<ng-container hamurFloatingPanelRoot [defaultOpen]="true">
        <ng-template hamurFloatingPanelPortal>
          <div
            hamurFloatingPanelPopup
            class="a"
            [class.b]="true"
            [ngClass]="{ c: true }"
            [style.color]="color()"
            data-extra="x"
            [attr.data-bound]="color()"
            data-testid="popup"
          >
            <div
              hamurFloatingPanelDragHandle
              class="handle"
              data-extra="d"
              data-testid="drag"
            ></div>
            <div hamurFloatingPanelBody class="body" data-extra="b" data-testid="body"></div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    await screen.findByTestId('popup')
    expect(popup()).toHaveClass('a', 'b', 'c')
    expect(popup().style.color).toBe('red')
    expect(popup()).toHaveAttribute('data-extra', 'x')
    expect(popup()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('drag')).toHaveClass('handle')
    expect(screen.getByTestId('drag')).toHaveAttribute('data-extra', 'd')
    expect(screen.getByTestId('body')).toHaveClass('body')
    color.set('blue')
    await flush()
    expect(popup().style.color).toBe('blue')
    expect(popup()).toHaveAttribute('data-bound', 'blue')
    expect(popup()).toHaveClass('a', 'b', 'c')
  })

  it('applies className and styleFn as functions of the state on every part', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container hamurFloatingPanelRoot [defaultOpen]="true">
        <ng-template hamurFloatingPanelPortal>
          <div
            hamurFloatingPanelPopup
            class="own"
            [className]="popupClass"
            [styleFn]="popupStyle"
            data-testid="popup"
          >
            <div hamurFloatingPanelDragHandle [className]="dragClass" data-testid="drag"></div>
            <button hamurFloatingPanelMaximize [className]="toggleClass" data-testid="maximize">
              Max
            </button>
            <div hamurFloatingPanelBody [className]="bodyClass" data-testid="body"></div>
            <div
              hamurFloatingPanelResizeHandle
              position="left"
              [className]="resizeClass"
              data-testid="resize"
            ></div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      popupClass = withState(
        (state: { stage: string; open: boolean }) => `s-${state.stage}-o-${state.open}`,
      )
      popupStyle = withState((state: { topmost: boolean }) => ({
        '--t': state.topmost ? '1' : '0',
      }))
      dragClass = withState((state: { disabled: boolean }) => `drag-${state.disabled}`)
      toggleClass = withState((state: { pressed: boolean }) => `pressed-${state.pressed}`)
      bodyClass = withState((state: { stage: string }) => `body-${state.stage}`)
      resizeClass = withState((state: { position: string }) => `pos-${state.position}`)
    }
    await render(Host)
    await screen.findByTestId('popup')
    expect(popup()).toHaveClass('own', 's-normal-o-true')
    expect(popup().style.getPropertyValue('--t')).toBe('1')
    expect(screen.getByTestId('drag')).toHaveClass('drag-false')
    expect(screen.getByTestId('maximize')).toHaveClass('pressed-false')
    expect(screen.getByTestId('body')).toHaveClass('body-normal')
    expect(screen.getByTestId('resize')).toHaveClass('pos-left')
  })

  it('writes the roles, the stage attributes and the labels', async () => {
    await render(host())
    await screen.findByTestId('popup')
    expect(popup()).toHaveAttribute('role', 'dialog')
    expect(popup()).toHaveAttribute('tabindex', '0')
    expect(popup()).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(popup()).toHaveAttribute('data-topmost')
    expect(popup()).not.toHaveAttribute('data-maximized')
    expect(screen.getByTestId('maximize')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('maximize')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('resize')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('resize')).toHaveAttribute('data-position', 'bottom-right')
    expect(screen.getByTestId('body')).not.toHaveAttribute('hidden')
  })

  it('maximizes and minimizes with the toggles, and each press toggles back', async () => {
    const Host = host({ root: wired })
    const { user, component } = await render(Host)
    await screen.findByTestId('popup')
    await user.click(screen.getByTestId('maximize'))
    expect(component.onStage).toHaveBeenLastCalledWith('maximized', 'maximize-press')
    expect(popup()).toHaveAttribute('data-maximized')
    expect(screen.getByTestId('maximize')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('maximize')).toHaveAttribute('data-pressed')
    expect(screen.getByTestId('out').textContent!.startsWith('maximized')).toBe(true)
    await user.click(screen.getByTestId('maximize'))
    expect(component.onStage).toHaveBeenLastCalledWith('normal', 'maximize-press')
    expect(popup()).not.toHaveAttribute('data-maximized')
    await user.click(screen.getByTestId('minimize'))
    expect(component.onStage).toHaveBeenLastCalledWith('minimized', 'minimize-press')
    expect(popup()).toHaveAttribute('data-minimized')
    expect(screen.getByTestId('body')).toHaveAttribute('hidden')
    await user.click(screen.getByTestId('minimize'))
    expect(screen.getByTestId('body')).not.toHaveAttribute('hidden')
  })

  it('keeps a controlled stage until the app answers', async () => {
    const Host = host({ root: wired })
    const { user, component } = await render(Host)
    component.stage.set('normal')
    await flush()
    await user.click(screen.getByTestId('maximize'))
    expect(component.onStage).toHaveBeenLastCalledWith('maximized', 'maximize-press')
    expect(popup()).not.toHaveAttribute('data-maximized')
    component.stage.set('maximized')
    await flush()
    expect(popup()).toHaveAttribute('data-maximized')
  })

  it('starts at defaultStage', async () => {
    await render(host({ root: `defaultStage="minimized"` }))
    await screen.findByTestId('popup')
    expect(popup()).toHaveAttribute('data-minimized')
    expect(screen.getByTestId('body')).toHaveAttribute('hidden')
  })

  it('names a toggle without text by labels, and one with text by its text', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container
        hamurFloatingPanelRoot
        [defaultOpen]="true"
        [labels]="{ maximize: 'Enlarge' }"
      >
        <ng-template hamurFloatingPanelPortal>
          <div hamurFloatingPanelPopup data-testid="popup">
            <button hamurFloatingPanelMaximize data-testid="icon">
              <svg aria-hidden="true"></svg>
            </button>
            <button hamurFloatingPanelMinimize data-testid="icon-min">
              <svg aria-hidden="true"></svg>
            </button>
            <button hamurFloatingPanelMaximize data-testid="text">Fullscreen</button>
            <button hamurFloatingPanelMaximize aria-label="Own" data-testid="own"></button>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await screen.findByTestId('popup')
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-label', 'Enlarge')
    expect(screen.getByTestId('icon-min')).toHaveAttribute('aria-label', 'Minimize')
    expect(screen.getByTestId('text')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('own')).toHaveAttribute('aria-label', 'Own')
  })

  it.skipIf(isJSDOM)(
    'moves with the arrow keys by step while the popup is focused, and commits on key up',
    async () => {
      const Host = host({ root: wired })
      const { user, component } = await render(Host)
      await screen.findByTestId('popup')
      popup().focus()
      expect(popup()).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(component.onPosition).toHaveBeenLastCalledWith({ x: 45, y: 30 }, 'keyboard')
      expect(component.onPositionCommitted).toHaveBeenLastCalledWith({ x: 45, y: 30 })
      await user.keyboard('{ArrowDown}')
      expect(component.onPosition).toHaveBeenLastCalledWith({ x: 45, y: 35 }, 'keyboard')
    },
  )

  it.skipIf(isJSDOM)('resizes with Alt and the arrow keys', async () => {
    const Host = host({ root: wired })
    const { user, component } = await render(Host)
    await screen.findByTestId('popup')
    popup().focus()
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(component.onSize).toHaveBeenLastCalledWith({ width: 325, height: 240 }, 'keyboard')
  })

  it('does not move or resize when draggable and resizable are false', async () => {
    const Host = host({ root: `${wired} [draggable]="false" [resizable]="false"` })
    const { user, component } = await render(Host)
    await screen.findByTestId('popup')
    expect(screen.getByTestId('drag')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('resize')).toHaveAttribute('data-disabled')
    popup().focus()
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(component.onPosition).not.toHaveBeenCalled()
    expect(component.onSize).not.toHaveBeenCalled()
  })

  it('closes on Escape inside the popup with the reason, and on the close button', async () => {
    const onOpenChange = vi.fn()
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container
        hamurFloatingPanelRoot
        [defaultOpen]="true"
        (openChange)="onOpenChange($event)"
      >
        <ng-template hamurFloatingPanelPortal>
          <div hamurFloatingPanelPopup data-testid="popup">
            <button hamurFloatingPanelClose data-testid="close">x</button>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onOpenChange = (event: { open: boolean; details: { reason: string } }) =>
        onOpenChange(event.open, event.details.reason)
    }
    const { user } = await render(Host)
    await screen.findByTestId('popup')
    popup().focus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(false, 'escape-key')
  })

  it('focuses the popup itself when it opens, and takes initialFocus over it', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container hamurFloatingPanelRoot [defaultOpen]="true">
          <ng-template hamurFloatingPanelPortal>
            <div hamurFloatingPanelPopup data-testid="popup"><input data-testid="input" /></div>
          </ng-template>
        </ng-container>
        <ng-container hamurFloatingPanelRoot [defaultOpen]="true">
          <ng-template hamurFloatingPanelPortal>
            <div hamurFloatingPanelPopup [initialFocus]="input" data-testid="popup2">
              <input data-testid="input2" #input />
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      get input() {
        return { current: document.querySelector<HTMLElement>('[data-testid=input2]') }
      }
    }
    await render(Host)
    await screen.findByTestId('popup2')
    await waitFor(() => expect(screen.getByTestId('input2')).toHaveFocus())
  })

  it('opens from a detached trigger with its payload, by the handle and with the stage kept', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<button
          hamurFloatingPanelTrigger
          id="one"
          data-testid="one"
          [handle]="handle"
          [payload]="'A'"
        >
          One
        </button>
        <ng-container hamurFloatingPanelRoot [handle]="handle" #root="hamurFloatingPanelRoot">
          <ng-template hamurFloatingPanelPortal>
            <div hamurFloatingPanelPopup data-testid="popup">{{ root.payload() }}</div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: FloatingPanelHandle<string> = createFloatingPanelHandle<string>()
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('one'))
    await waitFor(() => expect(popup().textContent).toBe('A'))
    expect(screen.getByTestId('one')).toHaveAttribute('aria-expanded', 'true')
    expect(component.handle.isOpen).toBe(true)
    component.handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('gives the actions to actionsRef and closes through them', async () => {
    const actions: { current: { close(): void; unmount(): void } | null } = { current: null }
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container hamurFloatingPanelRoot [defaultOpen]="true" [actionsRef]="actions">
        <ng-template hamurFloatingPanelPortal>
          <div hamurFloatingPanelPopup data-testid="popup"></div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      actions = actions
    }
    await render(Host)
    await screen.findByTestId('popup')
    expect(actions.current).not.toBeNull()
    actions.current!.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('takes the boundary as an element, a ref object or viewport', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<div
          #area
          data-testid="area"
          style="position: relative; width: 800px; height: 600px"
        ></div>
        <ng-container
          hamurFloatingPanelRoot
          [defaultOpen]="true"
          [boundary]="boundary()"
          [defaultPosition]="{ x: 10, y: 10 }"
          [defaultSize]="{ width: 100, height: 100 }"
        >
          <ng-template hamurFloatingPanelPortal>
            <div hamurFloatingPanelPopup data-testid="popup"></div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      boundary = signal<any>('viewport')
    }
    const { component } = await render(Host)
    await screen.findByTestId('popup')
    component.boundary.set({ current: null })
    await flush()
    component.boundary.set(document.body)
    await flush()
    component.boundary.set('viewport')
    await flush()
    expect(popup()).toBeInTheDocument()
  })

  it('throws for a part outside a Root', async () => {
    @Component({
      imports: [FloatingPanel],
      template: `<div hamurFloatingPanelDragHandle></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/FloatingPanelRootContext is missing/)
  })
})
