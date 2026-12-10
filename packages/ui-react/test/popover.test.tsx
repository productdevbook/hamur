import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Popover } from '../src/popover'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLElement | undefined

async function render(element: React.ReactElement, before?: () => void) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  before?.()
  await act(async () => root!.render(element))
  return container
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  vi.restoreAllMocks()
})

function TestPopover({ title }: { title?: { id?: string; render?: any } | undefined }) {
  return (
    <Popover.Root>
      <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popup">
            {title && <Popover.Title {...title}>Title</Popover.Title>}
            <Popover.Description id="description">Description</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

const byTestId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const press = (element: HTMLElement) => act(async () => element.click())

describe('Popover id references', () => {
  it('names the popup from the trigger only while the popup is open', async () => {
    await render(<TestPopover />)
    const trigger = byTestId('trigger')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    await press(trigger)
    const popup = byTestId('popup')
    expect(popup.id).not.toBe('')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    await press(trigger)
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })

  it('labels the popup by the title and describes it by the description', async () => {
    await render(<TestPopover title={{}} />)
    await press(byTestId('trigger'))
    const popup = byTestId('popup')
    const title = popup.querySelector('h2')!
    expect(title.id).not.toBe('')
    expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
    expect(popup.getAttribute('aria-describedby')).toBe('description')
  })

  it('stops naming a title whose render drops the ref once it unmounts', async () => {
    const title = { render: (props: any) => <h2 id={props.id}>{props.children}</h2> }
    await render(<TestPopover title={title} />)
    await press(byTestId('trigger'))
    const popup = byTestId('popup')
    const id = popup.querySelector('h2')!.id
    expect(id).not.toBe('')
    expect(popup.getAttribute('aria-labelledby')).toBe(id)
    await act(async () => root!.render(<TestPopover />))
    expect(popup.querySelector('h2')).toBe(null)
    expect(popup.hasAttribute('aria-labelledby')).toBe(false)
  })

  it("names the author's id on the title", async () => {
    await render(<TestPopover title={{ id: 'author-title' }} />)
    await press(byTestId('trigger'))
    expect(byTestId('popup').getAttribute('aria-labelledby')).toBe('author-title')
  })

  it('leaves aria-labelledby out without a title', async () => {
    await render(<TestPopover />)
    await press(byTestId('trigger'))
    expect(byTestId('popup').hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Popover asleep', () => {
  it('adds no document listener for 100 closed popovers, and the first press opens one', async () => {
    let added: ReturnType<typeof vi.spyOn> | undefined
    await render(
      <React.Fragment>
        {Array.from({ length: 100 }, (_, index) => (
          <Popover.Root key={index}>
            <Popover.Trigger data-testid={`trigger-${index}`}>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid={`popup-${index}`}>Content</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ))}
      </React.Fragment>,
      () => {
        added = vi.spyOn(document, 'addEventListener')
      },
    )
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[role="dialog"]')).toBe(null)

    await press(byTestId('trigger-7'))
    expect(byTestId('trigger-7').getAttribute('aria-expanded')).toBe('true')
    expect(byTestId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
  })
})

describe('Popover server render', () => {
  it('adds no document listener while rendering an open popover to a string, and a press outside calls no handler', async () => {
    const onOpenChange = vi.fn()
    const added = vi.spyOn(document, 'addEventListener')
    renderToString(
      <Popover.Root defaultOpen onOpenChange={onOpenChange}>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>,
    )
    expect(added).toHaveBeenCalledTimes(0)

    await render(<button data-testid="outside">Outside</button>)
    await press(byTestId('outside'))
    expect(onOpenChange).toHaveBeenCalledTimes(0)
  })
})

describe('Popover opened by its open prop', () => {
  const Controlled = ({ open }: { open: boolean }) => (
    <Popover.Root open={open}>
      <Popover.Trigger>Open</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popup">Content</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )

  it('mounts the popup with the enter style when a closed root is opened by its open prop', async () => {
    await render(<Controlled open={false} />)
    expect(byTestId('popup')).toBe(null)
    await act(async () => root!.render(<Controlled open />))
    expect(byTestId('popup').hasAttribute('data-starting-style')).toBe(true)
  })
})
