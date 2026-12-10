import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { PreviewCard } from '../src/preview-card'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: { rootProps?: Record<string, any>; triggerProps?: Record<string, any> }) {
  return (
    <PreviewCard.Root {...props.rootProps}>
      <PreviewCard.Trigger href="#" data-testid="trigger" delay={0} {...props.triggerProps}>
        Link
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Backdrop data-testid="backdrop" />
        <PreviewCard.Positioner data-testid="positioner">
          <PreviewCard.Popup data-testid="popup">
            <PreviewCard.Arrow data-testid="arrow" />
            Card
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  )
}

describe('Solid PreviewCard', () => {
  it('renders the trigger as a link and opens on hover, reporting the reason', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} triggerProps={{ closeDelay: 0 }} />)
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('A')
    expect(byId('popup')).toBe(null)

    await user.hover(trigger)
    await until(() => byId('popup') != null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-hover')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')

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

  it('hands the payload of the trigger that opened it to a function child', async () => {
    render(() => (
      <PreviewCard.Root>
        {(arg: { payload: number | undefined }) => (
          <>
            <PreviewCard.Trigger href="#" payload={1} delay={0} data-testid="t1">
              One
            </PreviewCard.Trigger>
            <PreviewCard.Trigger href="#" payload={2} delay={0} data-testid="t2">
              Two
            </PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>
                  <span data-testid="content">{arg.payload}</span>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </>
        )}
      </PreviewCard.Root>
    ))
    byId('t1')!.focus()
    await until(() => byId('content')?.textContent === '1')
    expect(byId('content')!.textContent).toBe('1')

    byId('t2')!.focus()
    await until(() => byId('content')?.textContent === '2')
    expect(byId('content')!.textContent).toBe('2')
  })

  it('opens and closes through a handle with a detached trigger', async () => {
    const handle = PreviewCard.createHandle<number>()
    render(() => (
      <>
        <PreviewCard.Trigger handle={handle} href="#" id="detached" payload={7}>
          Detached
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(arg: { payload: number | undefined }) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{arg.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </>
    ))
    expect(handle.isOpen).toBe(false)
    handle.open('detached')
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('7')
    expect(handle.isOpen).toBe(true)

    handle.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('keeps the size the viewport writes to the positioner when the positioner updates', async () => {
    render(() => (
      <PreviewCard.Root defaultOpen>
        <PreviewCard.Trigger href="#" data-testid="trigger">
          Link
        </PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup data-testid="popup">
              <PreviewCard.Viewport>Card</PreviewCard.Viewport>
            </PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))
    await until(() => byId('positioner')?.style.getPropertyValue('--positioner-width') !== '')
    const positioner = byId('positioner')!
    const width = positioner.style.getPropertyValue('--positioner-width')
    expect(width).not.toBe('')
    // A change of the positioner's own style (the starting transition style goes away, the
    // position updates) is applied a property at a time and leaves the variables in place.
    await new Promise((resolve) => setTimeout(resolve, 50))
    flush()
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe(width)
    expect(positioner.style.getPropertyValue('--positioner-height')).not.toBe('')
  })
})
