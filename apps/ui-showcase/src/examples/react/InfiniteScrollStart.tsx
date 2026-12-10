import * as React from 'react'
import { InfiniteScroll } from '@hamur/ui-react/infinite-scroll'
import { play } from '../play'

interface Message {
  id: number
  author: string
  text: string
}

const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return { id, author: authors[id % authors.length], text: lines[id % lines.length] }
  })
}

export default function InfiniteScrollStartExample() {
  const [messages, setMessages] = React.useState(() => makeMessages(31, 40))
  const scroller = React.useRef<HTMLDivElement>(null)

  React.useLayoutEffect(() => {
    const element = scroller.current
    if (element) element.scrollTop = element.scrollHeight
  }, [])

  async function load() {
    const first = messages[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - 10), first - 1)), 400),
    )
    setMessages((current) => [...older, ...current])
  }

  return (
    <div className="stack">
      <InfiniteScroll.Root
        className="infinite-scroll"
        hasMore={false}
        hasMoreStart={messages[0].id > 1}
        {...play('Root', { onLoadMore: load })}
      >
        <div ref={scroller} className="infinite-scroll-scroller">
          <InfiniteScroll.Sentinel
            side="start"
            className="infinite-scroll-edge"
            {...play('Sentinel')}
          >
            <InfiniteScroll.Loading className="infinite-scroll-status" {...play('Loading')}>
              Loading older messages…
            </InfiniteScroll.Loading>
            <InfiniteScroll.End className="infinite-scroll-status" {...play('End')}>
              This is the start of the conversation.
            </InfiniteScroll.End>
          </InfiniteScroll.Sentinel>
          <InfiniteScroll.Feed
            className="infinite-scroll-feed"
            aria-label="Messages"
            {...play('Feed')}
          >
            {messages.map((message, index) => (
              <InfiniteScroll.Article
                key={message.id}
                className="infinite-scroll-article"
                index={index}
                aria-labelledby={`infinite-scroll-start-${message.id}`}
                {...play('Article')}
              >
                <h4 id={`infinite-scroll-start-${message.id}`} className="infinite-scroll-title">
                  {message.author} · #{message.id}
                </h4>
                <p className="infinite-scroll-body">{message.text}</p>
              </InfiniteScroll.Article>
            ))}
          </InfiniteScroll.Feed>
        </div>
      </InfiniteScroll.Root>
      <p className="muted">{messages.length} of 40 messages loaded</p>
    </div>
  )
}
