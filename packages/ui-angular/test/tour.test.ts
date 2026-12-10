import { Component, ElementRef, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tour, createTourHandle } from '../src/tour'
import type { TourRootActions, TourStep } from '../src/tour'
import { flush, render, screen, waitFor } from './helpers'

const STEPS: TourStep<{ title: string }>[] = [
  { id: 'one', target: '#tour-one', data: { title: 'Welcome' } },
  { id: 'two', target: '#tour-two', data: { title: 'Search' } },
]

const PARTS = `
  <ng-template hamurTourPortal>
    <div hamurTourBackdrop data-testid="backdrop"></div>
    <div hamurTourSpotlight data-testid="spotlight"></div>
    <div hamurTourPositioner data-testid="positioner">
      <div hamurTourPopup data-testid="popup">
        <div hamurTourArrow data-testid="arrow"></div>
        <h2 hamurTourTitle data-testid="title">{{ tour.step()?.data?.title }}</h2>
        <p hamurTourDescription data-testid="description">Body</p>
        <span hamurTourProgress data-testid="progress"></span>
        <button hamurTourPrevious data-testid="previous"></button>
        <button hamurTourNext data-testid="next"></button>
        <button hamurTourSkip data-testid="skip">Later</button>
        <button hamurTourClose data-testid="close"></button>
      </div>
    </div>
  </ng-template>
`

describe('Tour smoke', () => {
  it('starts from the Trigger, moves with Next and Previous, reads the step from the Root, and closes', async () => {
    const onOpenChange = vi.fn()
    const onStepChange = vi.fn()
    @Component({
      imports: [Tour],
      template: ` <button id="tour-one" data-testid="one">One</button>
        <button id="tour-two" data-testid="two" aria-describedby="hint">Two</button>
        <ng-container
          hamurTourRoot
          [steps]="steps"
          #tour="hamurTourRoot"
          (openChange)="onOpenChange($event)"
          (stepChange)="onStepChange($event)"
        >
          <button hamurTourTrigger data-testid="trigger">Start</button>
          <span data-testid="index">{{ tour.index() }}/{{ tour.count() }}/{{ tour.open() }}</span>
          ${PARTS}
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      onOpenChange = onOpenChange
      onStepChange = onStepChange
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('type', 'button')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).not.toHaveAttribute('aria-expanded')
    expect(trigger).not.toHaveAttribute('basetourtrigger')
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(screen.getByTestId('index')).toHaveTextContent('-1/2/false')

    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2'))
    expect(onOpenChange.mock.calls[0][0].open).toBe(true)
    expect(onOpenChange.mock.calls[0][0].details.reason).toBe('trigger-press')
    expect(trigger).toHaveAttribute('data-popup-open')
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(popup).toHaveAttribute('data-first')
    expect(screen.getByTestId('title')).toHaveTextContent('Welcome')
    expect(screen.getByTestId('index')).toHaveTextContent('0/2/true')
    expect(screen.getByTestId('previous')).toHaveTextContent('Previous')
    expect(screen.getByTestId('previous')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('next')).toHaveTextContent('Next')
    expect(screen.getByTestId('skip')).toHaveTextContent('Later')
    expect(screen.getByTestId('close')).toHaveTextContent('Close tour')
    await waitFor(() => expect(popup).toHaveFocus())

    await user.click(screen.getByTestId('next'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('2 of 2'))
    expect(onStepChange.mock.calls[0][0].step).toBe('two')
    expect(onStepChange.mock.calls[0][0].details.reason).toBe('next-press')
    expect(screen.getByTestId('title')).toHaveTextContent('Search')
    expect(screen.getByTestId('next')).toHaveTextContent('Done')
    expect(screen.getByTestId('previous')).not.toHaveAttribute('aria-disabled')
    const description = screen.getByTestId('description')
    expect(screen.getByTestId('two').getAttribute('aria-describedby')).toBe(
      `hint ${description.id}`,
    )

    await user.click(screen.getByTestId('previous'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2'))
    expect(screen.getByTestId('two')).toHaveAttribute('aria-describedby', 'hint')

    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange.mock.lastCall![0].details.reason).toBe('close-press')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(screen.getByTestId('index')).toHaveTextContent('-1/2/false')
  })

  it('takes a controlled step, actionsRef, an ElementRef and a { current } target', async () => {
    const actionsRef: { current: TourRootActions | null } = { current: null }
    const onStepChange = vi.fn()
    @Component({
      imports: [Tour],
      template: ` <button data-testid="one">One</button>
        <button data-testid="two">Two</button>
        <ng-container
          hamurTourRoot
          #tour="hamurTourRoot"
          [steps]="steps()"
          [step]="step()"
          [actionsRef]="actionsRef"
          (stepChange)="onStepChange($event)"
        >
          ${PARTS}
        </ng-container>`,
    })
    class Host {
      steps = signal<TourStep[]>([])
      step = signal('one')
      actionsRef = actionsRef
      onStepChange = (event: { step: string }) => {
        onStepChange(event)
        this.step.set(event.step)
      }
    }
    const { component } = await render(Host)
    component.steps.set([
      { id: 'one', target: new ElementRef(screen.getByTestId('one')) },
      { id: 'two', target: { current: screen.getByTestId('two') } },
    ])
    await flush()

    actionsRef.current!.start()
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2'))
    expect(onStepChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('one').getAttribute('aria-describedby')).toBe(
      screen.getByTestId('description').id,
    )

    actionsRef.current!.goTo('two')
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('2 of 2'))
    expect(onStepChange.mock.lastCall![0].details.reason).toBe('imperative-action')
    expect(screen.getByTestId('two').getAttribute('aria-describedby')).toBe(
      screen.getByTestId('description').id,
    )
    expect(screen.getByTestId('one')).not.toHaveAttribute('aria-describedby')

    component.step.set('one')
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('1 of 2'))

    actionsRef.current!.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens from a detached Trigger at its step through a handle', async () => {
    const handle = createTourHandle()
    @Component({
      imports: [Tour],
      template: ` <button id="tour-one">One</button>
        <button id="tour-two">Two</button>
        <button hamurTourTrigger [handle]="handle" step="two" data-testid="detached">Start</button>
        <ng-container hamurTourRoot #tour="hamurTourRoot" [steps]="steps" [handle]="handle">
          ${PARTS}
        </ng-container>`,
    })
    class Host {
      steps = STEPS
      handle = handle
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('detached'))
    await waitFor(() => expect(screen.getByTestId('progress')).toHaveTextContent('2 of 2'))
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('detached')).toHaveAttribute('data-popup-open')
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })
})
