import { createSignal, Errored, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { Tour } from '../src/tour'

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const text = (id: string) => byId(id)?.textContent

const STEPS = [
  { id: 'one', target: '#target-one' },
  { id: 'two', target: '#target-two', side: 'top' as const },
  { id: 'three' },
]

function Targets() {
  return (
    <>
      <button id="target-one">One</button>
      <button id="target-two">Two</button>
    </>
  )
}

function Parts(props: { popup?: Record<string, any>; portal?: Record<string, any> }) {
  return (
    <Tour.Portal data-testid="portal" {...props.portal}>
      <Tour.Backdrop data-testid="backdrop" />
      <Tour.Spotlight data-testid="spotlight" />
      <Tour.Positioner data-testid="positioner">
        <Tour.Popup data-testid="popup" {...props.popup}>
          <Tour.Arrow data-testid="arrow" />
          <Tour.Title data-testid="title">Title</Tour.Title>
          <Tour.Description data-testid="description">Description</Tour.Description>
          <Tour.Progress data-testid="progress" />
          <Tour.Previous data-testid="previous" />
          <Tour.Next data-testid="next" />
          <Tour.Skip data-testid="skip" />
          <Tour.Close data-testid="close" />
        </Tour.Popup>
      </Tour.Positioner>
    </Tour.Portal>
  )
}

function Basic(props: {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  popup?: Record<string, any>
  portal?: Record<string, any>
}) {
  return (
    <>
      <Targets />
      <Tour.Root steps={STEPS} {...props.rootProps}>
        <Tour.Trigger data-testid="trigger" {...props.triggerProps}>
          Start
        </Tour.Trigger>
        <Parts popup={props.popup} portal={props.portal} />
      </Tour.Root>
    </>
  )
}

async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(byId('trigger')!)
  await until(() => byId('popup') != null)
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const result = container.textContent
  unmount()
  return result
}

describe('Tour idioms', () => {
  it('opens at the first step from its Trigger, with the Trigger and popup attributes', async () => {
    const user = userEvent.setup()
    render(() => <Basic />)
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.hasAttribute('data-base-ui-click-trigger')).toBe(true)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')).toBeNull()
    await open(user)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-first')).toBe(true)
    expect(popup.hasAttribute('data-last')).toBe(false)
    expect(byId('positioner')!.getAttribute('role')).toBe('presentation')
    expect(byId('backdrop')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('portal')!.hasAttribute('data-base-ui-portal')).toBe(true)
  })

  it.skipIf(!isBrowser)(
    'draws the Arrow and the Spotlight at a step with a laid out target',
    async () => {
      const user = userEvent.setup()
      render(() => <Basic />)
      await open(user)
      await until(() => byId('spotlight') != null)
      expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
      expect(byId('spotlight')!.getAttribute('aria-hidden')).toBe('true')
      expect(byId('spotlight')!.hasAttribute('data-open')).toBe(true)
      expect(byId('positioner')!.hasAttribute('data-side')).toBe(true)
      expect(byId('popup')!.hasAttribute('data-centered')).toBe(false)
    },
  )

  it('names the popup by its Title and describes it and the target by the Description', async () => {
    const user = userEvent.setup()
    render(() => <Basic />)
    await open(user)
    const popup = byId('popup')!
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(byId('title')!.tagName).toBe('H2')
    expect(popup.hasAttribute('aria-label')).toBe(false)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(byId('description')!.tagName).toBe('P')
    expect(document.getElementById('target-one')!.getAttribute('aria-describedby')).toBe(
      byId('description')!.id,
    )
  })

  it('names the popup by its step without a Title', async () => {
    const user = userEvent.setup()
    render(() => (
      <>
        <Targets />
        <Tour.Root steps={STEPS}>
          <Tour.Trigger data-testid="trigger">Start</Tour.Trigger>
          <Tour.Portal>
            <Tour.Positioner>
              <Tour.Popup data-testid="popup" />
            </Tour.Positioner>
          </Tour.Portal>
        </Tour.Root>
      </>
    ))
    await open(user)
    expect(byId('popup')!.getAttribute('aria-label')).toBe('Step 1 of 3')
    expect(byId('popup')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('renders the default texts of the parts and the state of Previous and Next', async () => {
    const user = userEvent.setup()
    render(() => <Basic />)
    await open(user)
    expect(text('progress')).toBe('1 of 3')
    expect(text('previous')).toBe('Previous')
    expect(text('next')).toBe('Next')
    expect(text('skip')).toBe('Skip tour')
    expect(text('close')).toBe('Close tour')
    const previous = byId('previous')!
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(previous.hasAttribute('disabled')).toBe(false)
    expect(byId('next')!.hasAttribute('aria-disabled')).toBe(false)
    expect(byId('next')!.hasAttribute('data-last')).toBe(false)
  })

  it('moves between steps with Next and Previous and reports each request', async () => {
    const user = userEvent.setup()
    const onStepChange = vi.fn()
    render(() => <Basic rootProps={{ onStepChange }} />)
    await open(user)
    await user.click(byId('next')!)
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
    const [id, details] = onStepChange.mock.lastCall!
    expect(id).toBe('two')
    expect(details.reason).toBe('next-press')
    expect(details.index).toBe(1)
    expect(details.count).toBe(3)
    expect(byId('previous')!.hasAttribute('aria-disabled')).toBe(false)
    expect(document.getElementById('target-two')!.getAttribute('aria-describedby')).toBe(
      byId('description')!.id,
    )
    await user.click(byId('previous')!)
    await until(() => text('progress') === '1 of 3')
    expect(text('progress')).toBe('1 of 3')
    expect(onStepChange.mock.lastCall![1].reason).toBe('previous-press')
  })

  it('shows a step without a target centered, without an Arrow, and finishes on the last Next', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ defaultStep: 'three', onOpenChange }} />)
    await open(user)
    const popup = byId('popup')!
    await until(() => popup.hasAttribute('data-centered'))
    expect(popup.hasAttribute('data-centered')).toBe(true)
    expect(popup.hasAttribute('data-last')).toBe(true)
    expect(byId('arrow')).toBeNull()
    expect(byId('positioner')!.hasAttribute('data-side')).toBe(false)
    expect(text('next')).toBe('Done')
    expect(byId('next')!.hasAttribute('data-last')).toBe(true)
    await user.click(byId('next')!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
    const [next, details] = onOpenChange.mock.lastCall!
    expect(next).toBe(false)
    expect(details.reason).toBe('complete')
  })

  it.each([
    { name: 'Skip', id: 'skip', reason: 'skip-press' },
    { name: 'Close', id: 'close', reason: 'close-press' },
  ])('closes with the $reason reason from $name', async ({ id, reason }) => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} />)
    await open(user)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await user.click(byId(id)!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(onOpenChange.mock.lastCall![1].reason).toBe(reason)
  })

  it('closes with Escape and moves with the arrow keys', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} />)
    await open(user)
    await until(() => document.activeElement === byId('popup'))
    await user.keyboard('{ArrowRight}')
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
    await user.keyboard('{ArrowLeft}')
    await until(() => text('progress') === '1 of 3')
    expect(text('progress')).toBe('1 of 3')
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
    expect(onOpenChange.mock.lastCall![1].reason).toBe('escape-key')
  })

  it('cancels an open change', async () => {
    const user = userEvent.setup()
    render(() => (
      <Basic rootProps={{ onOpenChange: (_: boolean, details: any) => details.cancel() }} />
    ))
    await user.click(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('hands the function child a live step, index, count, first, last and open', async () => {
    const user = userEvent.setup()
    const seen: string[] = []
    render(() => (
      <>
        <Targets />
        <Tour.Root steps={STEPS}>
          {(tour) => {
            seen.push('child')
            return (
              <>
                <Tour.Trigger data-testid="trigger">Start</Tour.Trigger>
                <span data-testid="args">
                  {`${tour.step?.id ?? 'none'}|${tour.index}|${tour.count}|${tour.first}|${tour.last}|${tour.open}`}
                </span>
                <Tour.Portal>
                  <Tour.Positioner>
                    <Tour.Popup data-testid="popup">
                      <Tour.Next data-testid="next" />
                      <Tour.Close data-testid="close" />
                    </Tour.Popup>
                  </Tour.Positioner>
                </Tour.Portal>
              </>
            )
          }}
        </Tour.Root>
      </>
    ))
    await settle()
    expect(text('args')).toBe('none|-1|3|false|false|false')
    await open(user)
    expect(text('args')).toBe('one|0|3|true|false|true')
    await user.click(byId('next')!)
    await until(() => text('args')?.startsWith('two') === true)
    expect(text('args')).toBe('two|1|3|false|false|true')
    await user.click(byId('close')!)
    await until(() => byId('popup') == null)
    await settle()
    expect(text('args')).toBe('none|-1|3|false|false|false')
    expect(seen).toEqual(['child'])
  })

  it('follows steps, labels and open given as signals', async () => {
    const user = userEvent.setup()
    const [steps, setSteps] = createSignal<any[]>(STEPS)
    const [labels, setLabels] = createSignal<Record<string, string> | undefined>(undefined)
    const [isOpen, setOpen] = createSignal(false)
    const onOpenChange = vi.fn((next: boolean) => setOpen(next))
    render(() => (
      <Basic
        rootProps={{
          get steps() {
            return steps()
          },
          get labels() {
            return labels()
          },
          get open() {
            return isOpen()
          },
          onOpenChange,
        }}
      />
    ))
    expect(byId('popup')).toBeNull()
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(text('progress')).toBe('1 of 3')
    setSteps(STEPS.slice(0, 2))
    await until(() => text('progress') === '1 of 2')
    expect(text('progress')).toBe('1 of 2')
    setLabels({ progress: 'Step {current}/{total}', skip: 'Leave' })
    await until(() => text('progress') === 'Step 1/2')
    expect(text('progress')).toBe('Step 1/2')
    expect(text('skip')).toBe('Leave')
    await user.click(byId('close')!)
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(isOpen()).toBe(false)
    expect(byId('popup')).toBeNull()
  })

  it('does not change open on its own while controlled', async () => {
    const user = userEvent.setup()
    render(() => <Basic rootProps={{ open: false }} />)
    await user.click(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('follows a controlled step and reports a request without changing it', async () => {
    const user = userEvent.setup()
    const [step, setStep] = createSignal('one')
    const onStepChange = vi.fn()
    render(() => (
      <Basic
        rootProps={{
          defaultOpen: true,
          get step() {
            return step()
          },
          onStepChange,
        }}
      />
    ))
    await until(() => byId('popup') != null)
    await until(() => text('progress') === '1 of 3')
    await user.click(byId('next')!)
    await settle()
    expect(onStepChange.mock.lastCall![0]).toBe('two')
    expect(text('progress')).toBe('1 of 3')
    setStep('two')
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
  })

  it('starts open at defaultStep and takes the step of the Trigger', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => (
      <Basic rootProps={{ defaultOpen: true, defaultStep: 'two' }} />
    ))
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
    unmount()
    await settle()
    render(() => <Basic triggerProps={{ step: 'two' }} />)
    await open(user)
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
  })

  it('does not open from a disabled Trigger', async () => {
    const user = userEvent.setup()
    render(() => <Basic triggerProps={{ disabled: true }} />)
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    await user.click(trigger)
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('is driven through actionsRef', async () => {
    const actionsRef: { current: any } = { current: null }
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ actionsRef, onOpenChange }} />)
    await settle()
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current.start('two')
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
    expect(onOpenChange.mock.lastCall![1].reason).toBe('imperative-action')
    actionsRef.current.next()
    await until(() => text('progress') === '3 of 3')
    expect(text('progress')).toBe('3 of 3')
    actionsRef.current.previous()
    await until(() => text('progress') === '2 of 3')
    actionsRef.current.goTo('one')
    await until(() => text('progress') === '1 of 3')
    expect(text('progress')).toBe('1 of 3')
    actionsRef.current.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
  })

  it('opens and closes through a handle with a detached Trigger', async () => {
    const handle = Tour.createHandle()
    render(() => (
      <>
        <Targets />
        <Tour.Trigger data-testid="detached" id="detached" handle={handle} step="two">
          Start
        </Tour.Trigger>
        <Tour.Root steps={STEPS} handle={handle}>
          <Parts />
        </Tour.Root>
      </>
    ))
    await settle()
    expect(handle.isOpen).toBe(false)
    byId('detached')!.click()
    await until(() => byId('popup') != null)
    expect(handle.isOpen).toBe(true)
    await until(() => text('progress') === '2 of 3')
    expect(text('progress')).toBe('2 of 3')
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
    handle.open('detached')
    await until(() => byId('popup') != null)
    expect(handle.isOpen).toBe(true)
  })

  it('leaves out the Backdrop of a step with backdrop false', async () => {
    const user = userEvent.setup()
    render(() => (
      <Basic
        rootProps={{
          steps: [{ id: 'one', target: '#target-one', backdrop: false }, ...STEPS.slice(1)],
        }}
      />
    ))
    await open(user)
    expect(byId('backdrop')).toBeNull()
    await user.click(byId('next')!)
    await until(() => byId('backdrop') != null)
    expect(byId('backdrop')).not.toBeNull()
  })

  it('puts the pointer blocker first in the Portal with modal, and none without it', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => <Basic />)
    await open(user)
    const first = byId('portal')!.firstElementChild!
    expect(first.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(first.hasAttribute('data-testid')).toBe(false)
    expect(first.hasAttribute('inert')).toBe(false)
    unmount()
    await settle()
    render(() => <Basic rootProps={{ modal: false }} />)
    await open(user)
    await settle()
    expect(byId('portal')!.querySelector('[data-base-ui-inert]:not([data-testid])')).toBeNull()
  })

  it('keeps the Portal mounted with keepMounted', async () => {
    render(() => <Basic portal={{ keepMounted: true }} />)
    await settle()
    expect(byId('portal')).not.toBeNull()
  })

  it('takes class, style, children and render as functions of the state, and the author handlers', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const handler = vi.fn()
    const refs: HTMLElement[] = []
    render(() => (
      <>
        <Targets />
        <Tour.Root steps={STEPS}>
          <Tour.Trigger data-testid="trigger">Start</Tour.Trigger>
          <Tour.Portal>
            <Tour.Positioner>
              <Tour.Popup
                data-testid="popup"
                className={(state: any) => (state.first ? 'is-first' : 'not-first')}
                style={(state: any) => ({ '--step': state.last ? 'last' : 'more' })}
                ref={(element: HTMLElement) => refs.push(element)}
              >
                <Tour.Progress
                  data-testid="progress"
                  render={(props: any, state: any) => <em {...props}>{`#${state.index}`}</em>}
                />
                <Tour.Next data-testid="next" onClick={onClick}>
                  {(state: any) => (state.last ? 'Finish' : 'Go on')}
                </Tour.Next>
                <Tour.Skip data-testid="skip" onClick={handler} />
              </Tour.Popup>
            </Tour.Positioner>
          </Tour.Portal>
        </Tour.Root>
      </>
    ))
    await open(user)
    const popup = byId('popup')!
    expect(popup.className).toBe('is-first')
    expect(popup.style.getPropertyValue('--step')).toBe('more')
    expect(refs).toContain(popup)
    expect(byId('progress')!.tagName).toBe('EM')
    expect(text('progress')).toBe('#0')
    expect(text('next')).toBe('Go on')
    await user.click(byId('next')!)
    await until(() => !byId('popup')!.classList.contains('is-first'))
    expect(byId('popup')!.className).toBe('not-first')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    await user.click(byId('skip')!)
    await settle()
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
  })

  it('keeps focusable and aria-disabled Previous on the first step, with focusableWhenDisabled false', async () => {
    const user = userEvent.setup()
    render(() => (
      <>
        <Targets />
        <Tour.Root steps={STEPS} defaultOpen>
          <Tour.Portal>
            <Tour.Positioner>
              <Tour.Popup data-testid="popup">
                <Tour.Previous data-testid="previous" focusableWhenDisabled={false} />
                <Tour.Next
                  data-testid="next"
                  nativeButton={false}
                  render={(props: any) => <div {...props} />}
                />
              </Tour.Popup>
            </Tour.Positioner>
          </Tour.Portal>
        </Tour.Root>
      </>
    ))
    await until(() => byId('popup') != null)
    expect(byId('previous')!.hasAttribute('disabled')).toBe(true)
    expect(byId('next')!.tagName).toBe('DIV')
    expect(byId('next')!.getAttribute('role')).toBe('button')
    await user.click(byId('next')!)
    await settle()
    expect(byId('next')).not.toBeNull()
  })

  it('warns once, in development, about duplicate step ids', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(() => (
        <Tour.Root steps={[{ id: 'twin-idioms' }, { id: 'twin-idioms' }]}>
          <Tour.Trigger>Start</Tour.Trigger>
        </Tour.Root>
      ))
      await settle()
      const logged = [...warn.mock.calls, ...error.mock.calls].filter((call) =>
        String(call[0]).includes('duplicate step ids'),
      )
      expect(logged).toHaveLength(1)
      expect(String(logged[0][0])).toContain('"twin-idioms"')
    } finally {
      warn.mockRestore()
      error.mockRestore()
    }
  })

  it('throws outside a Root, and not for a Positioner outside a Portal', () => {
    expect(message(() => <Tour.Popup />)).toContain('Tour parts must be placed within <Tour.Root>')
    expect(message(() => <Tour.Trigger>Start</Tour.Trigger>)).toContain(
      '<Tour.Trigger> must be either used within a <Tour.Root> component or provided with a handle.',
    )
    expect(
      message(() => (
        <Tour.Root steps={STEPS}>
          <Tour.Positioner />
        </Tour.Root>
      )),
    ).toBe('') // Decision 91: a Positioner without its Portal renders in place.
  })
})
