import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tour } from '../src/tour'
import type { TourRootActions, TourStep } from '../src/tour'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

const STEPS: TourStep[] = [
  { id: 'one', target: '#tour-idioms-one' },
  { id: 'two', target: '#tour-idioms-two' },
]

const TARGETS = `
  <button id="tour-idioms-one" data-testid="target-one">One</button>
  <button id="tour-idioms-two" data-testid="target-two">Two</button>`

const PARTS = `
  <ng-template hamurTourPortal>
    <div hamurTourBackdrop data-testid="backdrop"></div>
    <div hamurTourSpotlight data-testid="spotlight"></div>
    <div hamurTourPositioner data-testid="positioner">
      <div hamurTourPopup data-testid="popup">
        <div hamurTourArrow data-testid="arrow"></div>
        <h2 hamurTourTitle data-testid="title">Title</h2>
        <p hamurTourDescription data-testid="description">Body</p>
        <span hamurTourProgress data-testid="progress"></span>
        <button hamurTourPrevious data-testid="previous"></button>
        <button hamurTourNext data-testid="next"></button>
        <button hamurTourSkip data-testid="skip"></button>
        <button hamurTourClose data-testid="close"></button>
      </div>
    </div>
  </ng-template>`

describe('Tour idioms', () => {
  it('exposes the Root signals and a part through exportAs', async () => {
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container hamurTourRoot #tour="hamurTourRoot" [steps]="steps" defaultOpen>
          <output data-testid="out"
            >{{ tour.step()?.id }}|{{ tour.index() }}|{{ tour.count() }}|{{ tour.first() }}|{{
              tour.last()
            }}|{{ tour.open() }}</output
          >
          <ng-template hamurTourPortal>
            <div hamurTourPositioner #positioner="hamurTourPositioner" data-testid="positioner">
              <div hamurTourPopup data-testid="popup">
                <output data-testid="state"
                  >{{ positioner.state().open }}|{{ positioner.state().anchorHidden }}</output
                >
                <button hamurTourNext data-testid="next"></button>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      steps = STEPS
    }
    const { user } = await render(Host)
    await waitFor(() =>
      expect(screen.getByTestId('out')).toHaveTextContent('one|0|2|true|false|true'),
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('true|false'))
    await user.click(screen.getByTestId('next'))
    await waitFor(() =>
      expect(screen.getByTestId('out')).toHaveTextContent('two|1|2|false|true|true'),
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes, styles and ids', async () => {
    const color = signal('red')
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container hamurTourRoot [steps]="steps" defaultOpen>
          <button
            hamurTourTrigger
            id="my-trigger"
            class="a1"
            [class.a2]="true"
            data-extra="t"
            [attr.data-bound]="color()"
            [style.color]="color()"
            data-testid="trigger"
          >
            Start
          </button>
          <ng-template hamurTourPortal className="portal-a" [attrs]="{ 'data-portal': 'p' }">
            <div
              hamurTourBackdrop
              class="b1"
              data-extra="b"
              [attr.data-bound]="color()"
              [style.color]="color()"
              data-testid="backdrop"
            ></div>
            <div
              hamurTourPositioner
              class="p1"
              data-extra="p"
              [attr.data-bound]="color()"
              [style.color]="color()"
              data-testid="positioner"
            >
              <div
                hamurTourPopup
                class="u1"
                [class.u2]="true"
                data-extra="u"
                [attr.data-bound]="color()"
                [style.color]="color()"
                data-testid="popup"
              >
                <h2
                  hamurTourTitle
                  id="my-title"
                  class="h1"
                  data-extra="h"
                  [style.color]="color()"
                  data-testid="title"
                >
                  Title
                </h2>
                <p
                  hamurTourDescription
                  id="my-description"
                  class="d1"
                  data-extra="d"
                  [style.color]="color()"
                  data-testid="description"
                >
                  Body
                </p>
                <span
                  hamurTourProgress
                  class="g1"
                  data-extra="g"
                  [style.color]="color()"
                  data-testid="progress"
                ></span>
                <button
                  hamurTourPrevious
                  class="v1"
                  data-extra="v"
                  [style.color]="color()"
                  data-testid="previous"
                ></button>
                <button
                  hamurTourNext
                  class="n1"
                  data-extra="n"
                  [style.color]="color()"
                  data-testid="next"
                ></button>
                <button
                  hamurTourSkip
                  class="k1"
                  data-extra="k"
                  [style.color]="color()"
                  data-testid="skip"
                ></button>
                <button
                  hamurTourClose
                  class="c1"
                  data-extra="c"
                  [style.color]="color()"
                  data-testid="close"
                ></button>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      color = color
    }
    await render(Host)
    await waitFor(() =>
      expect(screen.getByTestId('target-one')).toHaveAttribute(
        'aria-describedby',
        'my-description',
      ),
    )

    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('id', 'my-trigger')
    expect(trigger).toHaveClass('a1', 'a2')
    expect(trigger).toHaveAttribute('data-extra', 't')
    expect(trigger).toHaveAttribute('data-bound', 'red')
    expect(trigger.style.color).toBe('red')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')

    const portal = document.querySelector('[data-portal="p"]')!
    expect(portal).toHaveClass('portal-a')
    expect(portal.contains(screen.getByTestId('popup'))).toBe(true)

    const kinds: [string, string, string][] = [
      ['backdrop', 'b1', 'b'],
      ['positioner', 'p1', 'p'],
      ['popup', 'u1', 'u'],
      ['title', 'h1', 'h'],
      ['description', 'd1', 'd'],
      ['progress', 'g1', 'g'],
      ['previous', 'v1', 'v'],
      ['next', 'n1', 'n'],
      ['skip', 'k1', 'k'],
      ['close', 'c1', 'c'],
    ]
    for (const [id, className, extra] of kinds) {
      const element = screen.getByTestId(id)
      expect(element, id).toHaveClass(className)
      expect(element, id).toHaveAttribute('data-extra', extra)
      expect(element.style.color, id).toBe('red')
    }
    for (const id of ['backdrop', 'positioner', 'popup']) {
      expect(screen.getByTestId(id), id).toHaveAttribute('data-bound', 'red')
    }
    expect(screen.getByTestId('popup')).toHaveClass('u2')
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'dialog')
    expect(screen.getByTestId('popup')).toHaveAttribute('aria-labelledby', 'my-title')
    expect(screen.getByTestId('popup')).toHaveAttribute('aria-describedby', 'my-description')
    expect(screen.getByTestId('target-one')).toHaveAttribute('aria-describedby', 'my-description')

    color.set('blue')
    await flush()
    expect(trigger.style.color).toBe('blue')
    expect(trigger).toHaveAttribute('data-bound', 'blue')
    expect(trigger).toHaveClass('a1', 'a2')
    expect(screen.getByTestId('popup').style.color).toBe('blue')
    expect(screen.getByTestId('popup')).toHaveClass('u1', 'u2')
    expect(screen.getByTestId('backdrop').style.color).toBe('blue')
  })

  it.skipIf(isJSDOM)('keeps what the template wrote on the Spotlight and the Arrow', async () => {
    const color = signal('red')
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container hamurTourRoot [steps]="steps" defaultOpen>
          <ng-template hamurTourPortal>
            <div
              hamurTourSpotlight
              class="s1"
              [class.s2]="true"
              data-extra="s"
              [attr.data-bound]="color()"
              [style.color]="color()"
              data-testid="spotlight"
            ></div>
            <div hamurTourPositioner>
              <div hamurTourPopup>
                <div
                  hamurTourArrow
                  class="r1"
                  data-extra="r"
                  [style.color]="color()"
                  data-testid="arrow"
                ></div>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      color = color
    }
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('spotlight')).toBeInTheDocument())
    const arrow = screen.getByTestId('arrow')
    expect(arrow).toHaveClass('r1')
    expect(arrow).toHaveAttribute('data-extra', 'r')
    expect(arrow).toHaveAttribute('aria-hidden', 'true')
    expect(arrow.style.color).toBe('red')
    const spotlight = screen.getByTestId('spotlight')
    expect(spotlight).toHaveClass('s1', 's2')
    expect(spotlight).toHaveAttribute('data-extra', 's')
    expect(spotlight).toHaveAttribute('data-bound', 'red')
    expect(spotlight.style.color).toBe('red')
    expect(spotlight).toHaveAttribute('aria-hidden', 'true')
    color.set('blue')
    await flush()
    expect(spotlight.style.color).toBe('blue')
    expect(spotlight).toHaveClass('s1', 's2')
    expect(arrow.style.color).toBe('blue')
  })

  it('takes the function forms of className and styleFn with the part state', async () => {
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container hamurTourRoot [steps]="steps" defaultOpen>
          <button hamurTourTrigger [className]="triggerClass" data-testid="trigger">Start</button>
          <ng-template hamurTourPortal>
            <div hamurTourPositioner [styleFn]="positionerStyle" data-testid="positioner">
              <div hamurTourPopup [className]="popupClass" data-testid="popup">
                <button
                  hamurTourPrevious
                  [className]="previousClass"
                  data-testid="previous"
                ></button>
                <button hamurTourNext [className]="nextClass" data-testid="next"></button>
                <span hamurTourProgress [className]="progressClass" data-testid="progress"></span>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      triggerClass = (state: { open: boolean }) => (state.open ? 'trigger-open' : 'trigger-closed')
      positionerStyle = (state: { open: boolean }) => ({ color: state.open ? 'green' : 'gray' })
      popupClass = (state: { open: boolean; first: boolean; last: boolean }) =>
        `popup-${state.open ? 'open' : 'closed'}-${state.first ? 'first' : ''}${state.last ? 'last' : ''}`
      previousClass = (state: { disabled: boolean }) => (state.disabled ? 'prev-off' : 'prev-on')
      nextClass = (state: { last: boolean }) => (state.last ? 'next-last' : 'next-more')
      progressClass = (state: { index: number; count: number }) =>
        `at-${state.index}-of-${state.count}`
    }
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveClass('popup-open-first'))
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-open')
    expect(screen.getByTestId('positioner').style.color).toBe('green')
    expect(screen.getByTestId('previous')).toHaveClass('prev-off')
    expect(screen.getByTestId('next')).toHaveClass('next-more')
    expect(screen.getByTestId('progress')).toHaveClass('at-0-of-2')

    await user.click(screen.getByTestId('next'))
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveClass('popup-open-last'))
    expect(screen.getByTestId('previous')).toHaveClass('prev-on')
    expect(screen.getByTestId('next')).toHaveClass('next-last')
    expect(screen.getByTestId('progress')).toHaveClass('at-1-of-2')
  })

  it('reads boolean and number inputs as attributes and as bindings', async () => {
    const disabled = signal(true)
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container
          hamurTourRoot
          [steps]="missing"
          defaultOpen
          targetTimeout="0"
          missingTarget="center"
          keyboardNavigation="false"
          describeTarget="false"
          spotlightPadding="12"
        >
          <button hamurTourTrigger [disabled]="disabled()" data-testid="trigger">Start</button>
          <div hamurTourTrigger nativeButton="false" data-testid="custom">Custom</div>
          <ng-template hamurTourPortal>
            <div hamurTourPositioner data-testid="positioner">
              <div hamurTourPopup data-testid="popup">
                <button hamurTourClose nativeButton="false" data-testid="close"></button>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      missing: TourStep[] = [{ id: 'gone', target: '#tour-idioms-missing' }]
      disabled = disabled
    }
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-centered'))
    expect(screen.getByTestId('popup')).not.toHaveAttribute('data-resolving')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-centered')
    expect(screen.getByTestId('trigger')).toBeDisabled()
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('custom')).toHaveAttribute('role', 'button')
    expect(screen.getByTestId('custom')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('close')).toHaveAttribute('role', 'button')

    disabled.set(false)
    await flush()
    expect(screen.getByTestId('trigger')).not.toBeDisabled()
    expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-disabled')
  })

  it('emits openChange, openChangeComplete and stepChange with their details, which can cancel', async () => {
    const onOpenChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    const onStepChange = vi.fn()
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container
          hamurTourRoot
          [steps]="steps"
          (openChange)="openChange($event)"
          (openChangeComplete)="onOpenChangeComplete($event)"
          (stepChange)="stepChange($event)"
        >
          <button hamurTourTrigger data-testid="trigger">Start</button>
          ${PARTS}
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      onOpenChangeComplete = onOpenChangeComplete
      cancelOpen = true
      cancelStep = true
      openChange(event: { open: boolean; details: { cancel(): void } }) {
        onOpenChange(event)
        if (this.cancelOpen) event.details.cancel()
      }
      stepChange(event: { step: string; details: { cancel(): void } }) {
        onStepChange(event)
        if (this.cancelStep) event.details.cancel()
      }
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0].open).toBe(true)
    expect(onOpenChange.mock.calls[0][0].details.reason).toBe('trigger-press')
    expect(screen.queryByTestId('popup')).toBe(null)

    component.cancelOpen = false
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2'))
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenCalledWith(true))

    await user.click(screen.getByTestId('next'))
    expect(onStepChange).toHaveBeenCalledTimes(1)
    expect(onStepChange.mock.calls[0][0].step).toBe('two')
    expect(onStepChange.mock.calls[0][0].details.reason).toBe('next-press')
    expect(onStepChange.mock.calls[0][0].details.index).toBe(1)
    expect(onStepChange.mock.calls[0][0].details.count).toBe(2)
    await flush()
    expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2')

    component.cancelStep = false
    await user.click(screen.getByTestId('next'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('2 of 2'))

    await user.click(screen.getByTestId('skip'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange.mock.lastCall![0].open).toBe(false)
    expect(onOpenChange.mock.lastCall![0].details.reason).toBe('skip-press')
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false))
  })

  it('follows a controlled open and a controlled step, and takes defaultStep', async () => {
    const actionsRef: { current: TourRootActions | null } = { current: null }
    const open = signal(false)
    const onOpenChange = vi.fn()
    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container
          hamurTourRoot
          [steps]="steps"
          [open]="open()"
          [defaultStep]="'two'"
          [actionsRef]="actionsRef"
          (openChange)="openChange($event)"
        >
          <button hamurTourTrigger data-testid="trigger">Start</button>
          ${PARTS}
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      open = open
      actionsRef = actionsRef
      openChange(event: { open: boolean }) {
        onOpenChange(event.open)
        this.open.set(event.open)
      }
    }
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('2 of 2'))
    expect(onOpenChange).toHaveBeenCalledWith(true)

    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(open()).toBe(false)

    open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(actionsRef.current).not.toBe(null)
  })

  it('throws outside its Root, and not for a Positioner without a Portal', async () => {
    @Component({
      imports: [Tour],
      template: `<button hamurTourTrigger>Start</button>`,
    })
    class Bare {}
    await expect(render(Bare)).rejects.toThrow(
      /<Tour\.Trigger> must be either used within a <Tour\.Root> component or provided with a handle/,
    )

    @Component({
      imports: [Tour],
      template: `<ng-template hamurTourPortal><div hamurTourPositioner></div></ng-template>`,
    })
    class NoRoot {}
    await expect(render(NoRoot)).rejects.toThrow(/TourRootContext is missing/)

    @Component({
      imports: [Tour],
      template: `${TARGETS}
        <ng-container hamurTourRoot [steps]="steps" defaultOpen>
          <div hamurTourPositioner></div>
        </ng-container>`,
    })
    class NoPortal {
      steps = STEPS
    }
    // Decision 91: a Positioner without its Portal renders in place.
    await expect(render(NoPortal)).resolves.toBeDefined()
  })
})
