import * as React from 'react'
import { Collapsible } from '@base-ui/react/collapsible'
import * as LogModule from '@base-ui/react/log'
import { Virtualizer } from '@base-ui/react/virtualizer'
import { act, screen } from '@mui/internal-test-utils'
import { frames } from '../neutral/timing'

export const Log = (LogModule as any).Log
export const ported = Log != null

export const HEIGHT = 200
export const LINE = 20

export interface Line {
  id: number
  text: string
  pending?: boolean | undefined
  announce?: boolean | undefined
}

/** `count` lines from id `first`, "Line <id>". */
export const seq = (first: number, count: number): Line[] =>
  Array.from({ length: count }, (_, index) => ({
    id: first + index,
    text: `Line ${first + index}`,
  }))

export interface OutputProps {
  lines?: Line[]
  rootProps?: Record<string, any>
  viewportProps?: Record<string, any>
  contentProps?: Record<string, any>
  itemProps?: Record<string, any>
  jumpProps?: Record<string, any>
  viewportHeight?: number
  viewportStyle?: Record<string, any>
  lineHeight?: number
  status?: boolean
}

/** A named Log of fixed-height lines with its JumpToEnd and Status. */
export function Output(props: OutputProps) {
  const {
    lines = seq(1, 3),
    rootProps,
    viewportProps,
    contentProps,
    itemProps,
    jumpProps,
    viewportHeight = HEIGHT,
    viewportStyle,
    lineHeight = LINE,
    status = true,
  } = props
  return (
    <Log.Root data-testid="root" style={{ display: 'block' }} {...rootProps}>
      <Log.Viewport
        data-testid="viewport"
        aria-label="Build output"
        style={{
          display: 'block',
          height: `${viewportHeight}px`,
          width: '300px',
          overflow: 'auto',
          ...viewportStyle,
        }}
        {...viewportProps}
      >
        <Log.Content data-testid="content" style={{ display: 'block' }} {...contentProps}>
          {lines.map((line) => (
            <Log.Item
              key={line.id}
              data-testid={`line-${line.id}`}
              style={{ display: 'block', height: `${lineHeight}px`, overflow: 'hidden' }}
              pending={line.pending}
              announce={line.announce}
              {...itemProps}
            >
              {line.text}
            </Log.Item>
          ))}
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd data-testid="jump" {...jumpProps} />
      {status ? <Log.Status data-testid="status" /> : null}
    </Log.Root>
  )
}

/** A Log whose third line from the end holds a Collapsible with a 400 px panel. */
export function Grouped(props: { open?: boolean | undefined; lines?: Line[] }) {
  const { open, lines = seq(1, 30) } = props
  return (
    <Log.Root data-testid="root" style={{ display: 'block' }}>
      <Log.Viewport
        data-testid="viewport"
        aria-label="Build output"
        style={{ display: 'block', height: `${HEIGHT}px`, width: '300px', overflow: 'auto' }}
      >
        <Log.Content style={{ display: 'block' }}>
          {lines.map((line) => (
            <Log.Item key={line.id} style={{ display: 'block' }}>
              {line.id === 28 ? (
                <Collapsible.Root {...(open === undefined ? {} : { open })}>
                  <Collapsible.Trigger data-testid="trigger">Details</Collapsible.Trigger>
                  <Collapsible.Panel>
                    <div style={{ height: '400px' }}>Trace</div>
                  </Collapsible.Panel>
                </Collapsible.Root>
              ) : (
                <div style={{ height: `${LINE}px` }}>{line.text}</div>
              )}
            </Log.Item>
          ))}
        </Log.Content>
      </Log.Viewport>
      <Log.Status />
    </Log.Root>
  )
}

/** A Log windowed by a Virtualizer that scrolls the Viewport. */
export function Windowed(props: {
  messages: number[]
  viewportHeight?: number
  rootProps?: Record<string, any>
}) {
  const { messages, viewportHeight = HEIGHT, rootProps } = props
  return (
    <Log.Root data-testid="root" style={{ display: 'block' }} {...rootProps}>
      <Log.Viewport
        data-testid="viewport"
        aria-label="Messages"
        style={{
          display: 'block',
          height: `${viewportHeight}px`,
          width: '300px',
          overflow: 'auto',
        }}
      >
        <Log.Content style={{ display: 'block' }}>
          <Virtualizer
            anchor="end"
            items={messages}
            scrollElement={null}
            itemHeight={LINE}
            style={{ display: 'block' }}
          >
            {(id: number, _index: number, rowProps: Record<string, any>) => (
              <div {...rowProps} style={{ ...rowProps.style, display: 'block' }}>
                <Log.Item data-testid={`line-${id}`} style={{ display: 'block' }}>
                  <div style={{ height: `${LINE}px` }}>{`Line ${id}`}</div>
                </Log.Item>
              </div>
            )}
          </Virtualizer>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd data-testid="jump" />
      <Log.Status data-testid="status" />
    </Log.Root>
  )
}

export const root = () => screen.getByTestId('root')
export const viewport = () => screen.getByTestId('viewport')
export const content = () => screen.getByTestId('content')
export const status = () => screen.getByTestId('status')
export const jump = () => screen.getByTestId('jump')
export const queryJump = () => screen.queryByTestId('jump')
/** Whether JumpToEnd is out of reach: not rendered, or hidden where a part's element cannot go. */
export const noJump = () => queryJump()?.hidden ?? true
export const line = (id: number) => screen.getByTestId(`line-${id}`)

/** What the Status holds: one entry per element. */
export const said = () => Array.from(status().children, (each) => each.textContent)

export const following = () => root().hasAttribute('data-following')

/** The px between the Viewport's position and its end. */
export const distance = () => {
  const element = viewport()
  return element.scrollHeight - element.clientHeight - element.scrollTop
}

/** Scroll events, resize observers and their renders. */
export const settle = () => frames(4)

/** A scroll the component did not write. */
export async function scrollTo(top: number) {
  await act(async () => {
    viewport().scrollTop = top
  })
  await settle()
}

export async function pointer(type: string, target: EventTarget, init: PointerEventInit = {}) {
  await act(async () => {
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId: 1, buttons: 1, ...init }),
    )
  })
}
