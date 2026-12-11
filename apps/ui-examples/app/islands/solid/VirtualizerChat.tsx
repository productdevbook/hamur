import { createSignal } from 'solid-js'
import { Virtualizer } from '@hamur/ui-solid/virtualizer'

const TOTAL = 1000
const PAGE = 30
const people = ['Ada', 'Grace']
const lines = [
  'Did the nightly build pass?',
  'Yes, all green.',
  'The flaky upload test failed once, then passed on the retry. I opened an issue so we stop ignoring it.',
  'Thanks!',
  'Can you look at the preview before the review this afternoon?',
]
const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index)

export default function VirtualizerChatExample() {
  const [messages, setMessages] = createSignal(range(TOTAL - PAGE + 1, TOTAL))
  const loadOlder = () =>
    setMessages((current) =>
      current[0] > 1
        ? [...range(Math.max(1, current[0] - PAGE), current[0] - 1), ...current]
        : current,
    )
  return (
    <div class="stack">
      <div role="log" aria-label="Messages" class="virtualizer-chat-log">
        <Virtualizer
          class="virtualizer-chat"
          style={{ height: '300px' }}
          anchor="end"
          items={messages()}
          itemHeight={68}
          onStartReached={loadOlder}
        >
          {(id: number, _index: number, props) => (
            <div {...props} class="virtualizer-message" data-author={people[id % 2]}>
              <span class="virtualizer-row-meta">
                {people[id % 2]} · #{id}
              </span>
              <span>{lines[id % lines.length]}</span>
            </div>
          )}
        </Virtualizer>
      </div>
      <p class="muted">
        Loaded {messages().length} of {TOTAL.toLocaleString('en-US')} messages
      </p>
    </div>
  )
}
