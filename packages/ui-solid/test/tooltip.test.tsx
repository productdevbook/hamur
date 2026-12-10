import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Tooltip } from '../src/tooltip'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  label?: string
}) {
  return (
    <Tooltip.Root {...props.rootProps}>
      <Tooltip.Trigger data-testid="trigger" delay={0} {...props.triggerProps}>
        Trigger
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner data-testid="positioner">
          <Tooltip.Popup data-testid="popup">
            <Tooltip.Arrow data-testid="arrow" />
            {props.label ?? 'Label'}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

describe('Solid Tooltip', () => {
  it('renders the trigger as a button of type button', () => {
    render(() => <Basic />)
    expect(byId('trigger')!.getAttribute('type')).toBe('button')
  })

  it('opens on hover and closes on leave, reporting the reasons', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} triggerProps={{ closeDelay: 0 }} />)
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)

    await user.hover(trigger)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-hover')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    // Top by default; it flips when the trigger is at the top of the page (a real browser).
    expect(['top', 'bottom']).toContain(byId('positioner')!.getAttribute('data-side'))
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')

    await user.unhover(trigger)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
  })

  it('opens on focus and closes on Escape', async () => {
    const user = userEvent.setup()
    render(() => <Basic />)
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)

    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('does not open when disabled', async () => {
    const user = userEvent.setup()
    render(() => <Basic rootProps={{ disabled: true }} />)
    await user.hover(byId('trigger')!)
    await new Promise((resolve) => setTimeout(resolve, 50))
    flush()
    expect(byId('popup')).toBe(null)
  })

  it('closes when the trigger is clicked unless closeOnClick is false', async () => {
    const user = userEvent.setup()
    render(() => <Basic />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    await user.click(byId('trigger')!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('works controlled', async () => {
    const [open, setOpen] = createSignal(false)
    render(() => <Basic rootProps={{ open: open() }} />)
    expect(byId('popup')).toBe(null)
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  // BN-268: with one revision signal for the whole popup store, an effect that wrote one
  // property (the instant type) ran again for its own write when it read another.
  it('opens and closes controlled without an effect running again for its own write', async () => {
    enableReactivityDiagnostics()
    const [open, setOpen] = createSignal(false)
    render(() => <Basic rootProps={{ open: open() }} />)
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(
      takeReactivityDiagnostics().filter((finding) =>
        finding.startsWith('EFFECT_WRITES_OWN_SOURCE'),
      ),
    ).toEqual([])
  })

  it('opens an adjacent tooltip of a provider instantly', async () => {
    const user = userEvent.setup()
    render(() => (
      <Tooltip.Provider delay={0} timeout={400}>
        {[1, 2].map((index) => (
          <Tooltip.Root>
            <Tooltip.Trigger data-testid={`trigger-${index}`}>Trigger {index}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid={`popup-${index}`}>Label {index}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))}
      </Tooltip.Provider>
    ))
    await user.hover(byId('trigger-1')!)
    await until(() => byId('popup-1') != null)
    expect(byId('popup-1')).not.toBe(null)

    await user.hover(byId('trigger-2')!)
    await until(() => byId('popup-2') != null)
    expect(byId('popup-2')).not.toBe(null)
    // The first tooltip was closed because the second opened, which is an instant phase.
    await until(() => byId('popup-1') == null)
    expect(byId('popup-1')).toBe(null)
  })

  it('shows the payload of the hovered detached trigger', async () => {
    const user = userEvent.setup()
    const handle = Tooltip.createHandle<string>()
    render(() => (
      <>
        {['a', 'b'].map((payload) => (
          <Tooltip.Trigger
            handle={handle}
            id={`trigger-${payload}`}
            data-testid={`trigger-${payload}`}
            payload={payload}
            delay={0}
            closeDelay={100}
          >
            Trigger {payload}
          </Tooltip.Trigger>
        ))}
        <Tooltip.Root handle={handle}>
          {({ payload }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">Payload {payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))
    await user.hover(byId('trigger-a')!)
    await until(() => byId('popup')?.textContent === 'Payload a')
    expect(byId('popup')!.textContent).toBe('Payload a')
    await user.hover(byId('trigger-b')!)
    await until(() => byId('popup')?.textContent === 'Payload b')
    expect(byId('popup')!.textContent).toBe('Payload b')
    expect(handle.isOpen).toBe(true)
  })

  it('follows the cursor on the tracked axis', async () => {
    const user = userEvent.setup()
    render(() => <Basic rootProps={{ trackCursorAxis: 'x' }} />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(byId('positioner')!.getAttribute('data-instant')).toBe('tracking-cursor')
  })
})
