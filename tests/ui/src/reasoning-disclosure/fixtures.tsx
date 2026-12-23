import * as React from 'react'
import * as ReasoningDisclosureModule from '@base-ui/react/reasoning-disclosure'
import * as LogModule from '@base-ui/react/log'
import { afterEach, beforeEach, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { frames } from '../neutral/timing'

/**
 * Shared by the Reasoning Disclosure suite. The module is read through its namespace: an adapter
 * without the port gets the unported stub, which has no `ReasoningDisclosure`, and the suite skips
 * (`ported`) instead of failing to link.
 */
export const ReasoningDisclosure = (ReasoningDisclosureModule as Record<string, any>)
  .ReasoningDisclosure
export const ported = ReasoningDisclosure != null

const Log = (LogModule as Record<string, any>).Log

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)
export const root = () => byTestId('root')
export const trigger = () => byTestId('trigger')
export const time = () => byTestId('time')
export const panel = () => queryTestId('panel')
export const viewport = () => byTestId('viewport')
export const status = () => byTestId('status')
export const spoken = () => status().textContent!.trim()
export const expanded = () => trigger().getAttribute('aria-expanded') === 'true'

export async function press(element: HTMLElement = trigger()) {
  await act(async () => {
    element.click()
  })
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function select(node: Node) {
  await act(async () => {
    document.getSelection()!.selectAllChildren(node)
    document.dispatchEvent(new Event('selectionchange'))
  })
}

/** What the browser does when its page search finds text in a panel kept findable. */
export async function reveal() {
  await act(async () => {
    panel()!.dispatchEvent(new Event('beforematch', { bubbles: true }))
  })
}

/** A scroll the component did not write, with its events and renders. */
export async function scrollTo(top: number) {
  await act(async () => {
    viewport().scrollTop = top
  })
  await frames(4)
}

export const distance = () => {
  const element = viewport()
  return element.scrollHeight - element.clientHeight - element.scrollTop
}

/** The clock of the timers, the frames, `Date` and `performance.now`, installed before the render. */
export function useRunClock() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'Date',
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    })
  })
  afterEach(() => {
    document.getSelection()?.removeAllRanges()
    vi.useRealTimers()
  })
}

export interface BlockProps {
  status?: 'running' | 'done' | 'error'
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  timeProps?: Record<string, any>
  panelProps?: Record<string, any>
  viewportProps?: Record<string, any>
  statusProps?: Record<string, any>
  lines?: number
  withStatus?: boolean
}

/** A block whose Viewport holds lines of 20 px and a button, between two buttons of the page. */
export function Block({
  status,
  rootProps,
  triggerProps,
  timeProps,
  panelProps,
  viewportProps,
  statusProps,
  lines = 2,
  withStatus = true,
}: BlockProps) {
  return (
    <div>
      <ReasoningDisclosure.Root
        data-testid="root"
        locale="en-US"
        {...(status === undefined ? {} : { status })}
        {...rootProps}
      >
        <ReasoningDisclosure.Trigger data-testid="trigger" {...triggerProps}>
          Thinking <ReasoningDisclosure.Time data-testid="time" {...timeProps} />
        </ReasoningDisclosure.Trigger>
        <ReasoningDisclosure.Panel data-testid="panel" style={{ display: 'block' }} {...panelProps}>
          <ReasoningDisclosure.Viewport
            data-testid="viewport"
            style={{ display: 'block', height: '100px', width: '200px', overflow: 'auto' }}
            {...viewportProps}
          >
            {Array.from({ length: lines }, (_, index) => (
              <div key={index} data-testid={`line-${index + 1}`} style={{ height: '20px' }}>
                Step {index + 1}
              </div>
            ))}
            <button type="button" data-testid="source">
              Source
            </button>
          </ReasoningDisclosure.Viewport>
        </ReasoningDisclosure.Panel>
        {withStatus ? <ReasoningDisclosure.Status data-testid="status" {...statusProps} /> : null}
      </ReasoningDisclosure.Root>
      <p data-testid="outside">Outside</p>
      <button type="button" data-testid="next">
        Next
      </button>
    </div>
  )
}

/** A block inside a Log's Item, with no Status of its own. */
export function InLog({ run }: { run: 'running' | 'done' }) {
  return (
    <Log.Root data-testid="log" announceDelay={100} style={{ display: 'block' }}>
      <Log.Viewport aria-label="Conversation" style={{ display: 'block' }}>
        <Log.Content style={{ display: 'block' }}>
          <Log.Item style={{ display: 'block' }}>Question</Log.Item>
          {run === 'done' ? (
            <Log.Item style={{ display: 'block' }}>
              <ReasoningDisclosure.Root status="done" defaultOpen>
                <ReasoningDisclosure.Trigger>Thought it over</ReasoningDisclosure.Trigger>
                <ReasoningDisclosure.Panel>
                  <div>Private trace</div>
                </ReasoningDisclosure.Panel>
              </ReasoningDisclosure.Root>
              <div>The answer</div>
            </Log.Item>
          ) : null}
        </Log.Content>
      </Log.Viewport>
      <Log.Status data-testid="log-status" />
    </Log.Root>
  )
}
