import * as React from 'react'
import * as ThreadModule from '@base-ui/react/message-thread'
import { InfiniteScroll } from '@base-ui/react/infinite-scroll'
import { Virtualizer } from '@base-ui/react/virtualizer'
import { act, screen } from '@mui/internal-test-utils'
import { frames } from '../neutral/timing'

export const MessageThread = (ThreadModule as any).MessageThread
export const getMessageThreadRows = (ThreadModule as any).getMessageThreadRows
export const ported = MessageThread != null

export const DATE = Date.UTC(2026, 0, 5, 9, 30)
export const DAY = 86_400_000
export const HEIGHT = 200
export const MESSAGE_HEIGHT = 40

export interface Message {
  id: string
  author: string
  text: string
  own?: boolean | undefined
  pending?: boolean | undefined
  announce?: boolean | undefined
  date?: number | undefined
  bodyHeight?: number | undefined
  /** Props of the message's Branches. */
  branches?: Record<string, any> | undefined
}

export const message = (id: string | number, given: Partial<Message> = {}): Message => ({
  id: String(id),
  author: 'Grace',
  text: `Text ${id}`,
  ...given,
})

/** `count` messages of Grace's from id `first`. */
export const seq = (first: number, count: number): Message[] =>
  Array.from({ length: count }, (_, index) => message(first + index))

export const rowsOf = (messages: Message[], unreadId?: string) =>
  getMessageThreadRows(messages, {
    getId: (each: Message) => each.id,
    getAuthor: (each: Message) => each.author,
    getDate: (each: Message) => each.date ?? DATE,
    timeZone: 'UTC',
    unreadId,
  }) as any[]

function Actions(props: { id: string; branches: Record<string, any> }) {
  const { id, branches } = props
  return (
    <MessageThread.Branches data-testid={`branches-${id}`} {...branches}>
      <MessageThread.BranchPrevious data-testid={`previous-${id}`}>
        {'<'}
      </MessageThread.BranchPrevious>
      <MessageThread.BranchCount data-testid={`count-${id}`} />
      <MessageThread.BranchNext data-testid={`next-${id}`}>{'>'}</MessageThread.BranchNext>
    </MessageThread.Branches>
  )
}

export function Row(props: {
  row: any
  height?: number | undefined
  messageProps?: Record<string, any> | undefined
}) {
  const { row, height, messageProps } = props
  if (row.type === 'date') {
    return <MessageThread.DateSeparator data-testid={row.key} date={row.date} />
  }
  if (row.type === 'unread') {
    return <MessageThread.UnreadMarker data-testid="unread" />
  }
  const each: Message = row.message
  return (
    <MessageThread.Message
      data-testid={`message-${each.id}`}
      messageId={each.id}
      own={each.own}
      pending={each.pending}
      announce={each.announce}
      groupStart={row.groupStart}
      groupEnd={row.groupEnd}
      style={{
        display: 'block',
        ...(height ? { height: `${height}px`, overflow: 'hidden' } : null),
      }}
      {...messageProps}
    >
      <MessageThread.Author data-testid={`author-${each.id}`}>{each.author}</MessageThread.Author>
      <MessageThread.Time data-testid={`time-${each.id}`} date={each.date ?? DATE} />
      <MessageThread.Body
        data-testid={`body-${each.id}`}
        style={
          each.bodyHeight
            ? { display: 'block', height: `${each.bodyHeight}px`, overflow: 'hidden' }
            : undefined
        }
      >
        {each.text}
      </MessageThread.Body>
      <button type="button" data-testid={`copy-${each.id}`}>
        Copy
      </button>
      <textarea data-testid={`note-${each.id}`} aria-label={`Note ${each.id}`} rows={1} />
      {each.branches ? <Actions id={each.id} branches={each.branches} /> : null}
    </MessageThread.Message>
  )
}

export interface ThreadProps {
  messages?: Message[]
  unreadId?: string | undefined
  rootProps?: Record<string, any>
  viewportProps?: Record<string, any>
  jumpProps?: Record<string, any>
  messageProps?: Record<string, any>
  /** Each message's height in px, for the cases that read the layout. */
  height?: number | undefined
}

/** A named MessageThread built from the rows of `messages`, with its JumpToEnd and Status. */
export function Thread(props: ThreadProps) {
  const {
    messages = [message('a', { author: 'Ada' }), message('b')],
    unreadId,
    rootProps,
    viewportProps,
    jumpProps,
    messageProps,
    height,
  } = props
  return (
    <MessageThread.Root
      data-testid="root"
      locale="en-US"
      timeZone="UTC"
      style={{ display: 'block' }}
      {...rootProps}
    >
      <MessageThread.Viewport
        data-testid="viewport"
        aria-label="Conversation"
        style={{ display: 'block', height: `${HEIGHT}px`, width: '300px', overflow: 'auto' }}
        {...viewportProps}
      >
        <MessageThread.Content data-testid="content" style={{ display: 'block' }}>
          {rowsOf(messages, unreadId).map((row) => (
            <Row key={row.key} row={row} height={height} messageProps={messageProps} />
          ))}
        </MessageThread.Content>
      </MessageThread.Viewport>
      <MessageThread.JumpToEnd data-testid="jump" {...jumpProps} />
      <MessageThread.Status data-testid="status" />
    </MessageThread.Root>
  )
}

/** The conversation of a branch switch: the turn's replies change with the branch shown. */
export function Turns(props: {
  replies?: boolean
  rootProps?: Record<string, any>
  onBranchChange?: (branch: number, details: any) => void
  /** How tall the turn's Body is in each branch. */
  turnHeights?: number[]
}) {
  const { replies = false, rootProps, onBranchChange, turnHeights } = props
  const [branch, setBranch] = React.useState(0)
  const turn = message('turn', {
    text: `Answer ${branch + 1}`,
    bodyHeight: turnHeights?.[branch],
    branches: {
      branch,
      branchCount: 3,
      onBranchChange(next: number, details: any) {
        setBranch(next)
        onBranchChange?.(next, details)
      },
    },
  })
  const messages = [
    ...seq(1, 3),
    turn,
    ...(replies
      ? [
          message(`follow-${branch}`, { author: 'Ada' }),
          message(`reply-${branch}`, { text: `Reply ${branch}` }),
        ]
      : []),
  ]
  return <Thread messages={messages} rootProps={rootProps} />
}

/** Older messages loaded through InfiniteScroll, without its Feed. */
export function Paged(props: { onLoad?: () => void }) {
  const [messages, setMessages] = React.useState(() => seq(11, 20))
  return (
    <InfiniteScroll.Root
      hasMore={false}
      hasMoreStart={messages[0].id === '11'}
      itemCount={messages.length}
      onLoadMore={() => {
        props.onLoad?.()
        setMessages((current) => [...seq(1, 10), ...current])
      }}
    >
      <MessageThread.Root data-testid="root" locale="en-US" timeZone="UTC">
        <MessageThread.Viewport
          data-testid="viewport"
          aria-label="Conversation"
          style={{ display: 'block', height: `${HEIGHT}px`, width: '300px', overflow: 'auto' }}
        >
          <InfiniteScroll.Sentinel side="start" style={{ display: 'block', height: '1px' }} />
          <MessageThread.Content style={{ display: 'block' }}>
            {rowsOf(messages).map((row) => (
              <Row key={row.key} row={row} height={MESSAGE_HEIGHT} />
            ))}
          </MessageThread.Content>
        </MessageThread.Viewport>
        <MessageThread.Status data-testid="status" />
      </MessageThread.Root>
    </InfiniteScroll.Root>
  )
}

/** A thread windowed by a Virtualizer that scrolls the Viewport. */
export function Windowed(props: {
  messages: Message[]
  unreadId?: string | undefined
  rootProps?: Record<string, any>
}) {
  const { messages, unreadId, rootProps } = props
  const rows = rowsOf(messages, unreadId)
  return (
    <MessageThread.Root
      data-testid="root"
      locale="en-US"
      timeZone="UTC"
      style={{ display: 'block' }}
      {...rootProps}
    >
      <MessageThread.Viewport
        data-testid="viewport"
        aria-label="Conversation"
        style={{ display: 'block', height: `${HEIGHT}px`, width: '300px', overflow: 'auto' }}
      >
        <MessageThread.Content style={{ display: 'block' }}>
          <Virtualizer
            anchor="end"
            items={rows}
            getItemKey={(row: any) => row.key}
            scrollElement={null}
            itemHeight={MESSAGE_HEIGHT}
            style={{ display: 'block' }}
          >
            {(row: any, _index: number, rowProps: Record<string, any>) => (
              <div
                {...rowProps}
                style={{
                  ...rowProps.style,
                  display: 'block',
                  height: `${MESSAGE_HEIGHT}px`,
                  overflow: 'hidden',
                }}
              >
                <Row row={row} />
              </div>
            )}
          </Virtualizer>
        </MessageThread.Content>
      </MessageThread.Viewport>
      <MessageThread.JumpToEnd data-testid="jump" />
      <MessageThread.Status data-testid="status" />
    </MessageThread.Root>
  )
}

export const root = () => screen.getByTestId('root')
export const viewport = () => screen.getByTestId('viewport')
export const status = () => screen.getByTestId('status')
export const jump = () => screen.getByTestId('jump')
export const queryJump = () => screen.queryByTestId('jump')
export const item = (id: string | number) => screen.getByTestId(`message-${id}`)
export const queryItem = (id: string | number) => screen.queryByTestId(`message-${id}`)
export const part = (name: string, id: string | number) => screen.getByTestId(`${name}-${id}`)

/** What the Status holds: one entry per element. */
export const said = () => Array.from(status().children, (each) => each.textContent)

export const following = () => root().hasAttribute('data-following')

/** The px between the Viewport's position and its end. */
export const distance = () => {
  const element = viewport()
  return element.scrollHeight - element.clientHeight - element.scrollTop
}

/** How far below the Viewport's top an element starts. */
export const topIn = (element: Element) =>
  element.getBoundingClientRect().top - viewport().getBoundingClientRect().top

export const settle = () => frames(4)

export async function scrollTo(top: number) {
  await act(async () => {
    viewport().scrollTop = top
  })
  await settle()
}
