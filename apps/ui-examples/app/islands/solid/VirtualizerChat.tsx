import { createSignal } from 'solid-js'
import { Log } from '@hamur/ui-solid/log'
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
  const [viewport, setViewport] = createSignal<HTMLDivElement | null>(null)
  return (
    <div class="stack">
      <Log.Root class="log-box">
        <Log.Viewport
          ref={setViewport}
          class="virtualizer-chat"
          style={{ height: '300px' }}
          aria-label="Messages"
        >
          <Log.Content>
            <Virtualizer
              anchor="end"
              items={messages()}
              itemHeight={68}
              scrollElement={viewport()}
              onStartReached={loadOlder}
            >
              {(id: number, _index: number, props) => (
                <Log.Item {...props} class="virtualizer-message" data-author={people[id % 2]}>
                  <span class="virtualizer-row-meta">
                    {people[id % 2]} · #{id}
                  </span>
                  <span>{lines[id % lines.length]}</span>
                </Log.Item>
              )}
            </Virtualizer>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button log-jump" />
        <Log.Status />
      </Log.Root>
      <p class="muted">
        Loaded {messages().length} of {TOTAL.toLocaleString('en-US')} messages
      </p>
    </div>
  )
}
