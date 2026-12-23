import { createSignal, For } from 'solid-js'
import { ListDetail } from '@hamur/ui-solid/list-detail'
import { Splitter } from '@hamur/ui-solid/splitter'
import { play } from './_play'

const MAILS = [
  {
    id: 'ada',
    sender: 'Ada Lovelace',
    subject: 'Engine notes',
    text: 'The notes on the engine are ready. Read the last table first.',
  },
  {
    id: 'grace',
    sender: 'Grace Hopper',
    subject: 'Found the fault',
    text: 'It was a moth in a relay. It is taped into the log book now.',
  },
  {
    id: 'alan',
    sender: 'Alan Turing',
    subject: 'Lunch on Friday',
    text: 'Friday at one, the usual table. Bring the chess set.',
  },
]

export default function ListDetailSplitterExample() {
  const [value, setValue] = createSignal<string | null>(null)
  const mail = () => MAILS.find((entry) => entry.id === value())

  return (
    <div class="list-detail-box">
      <ListDetail.Root
        class="list-detail"
        value={value()}
        {...play('Root', { onValueChange: setValue })}
      >
        <Splitter.Root class="list-detail-splitter">
          <Splitter.Panel
            value="list"
            aria-label="Messages"
            defaultSize="220px"
            minSize="160px"
            maxSize="320px"
            class="list-detail-list-panel"
          >
            <ListDetail.List class="list-detail-list" {...play('List')}>
              <ul class="list-detail-rows">
                <For each={MAILS}>
                  {(entry) => (
                    <li>
                      <ListDetail.Item class="list-detail-item" value={entry.id} {...play('Item')}>
                        <span class="list-detail-sender">{entry.sender}</span>
                        <span class="list-detail-subject">{entry.subject}</span>
                      </ListDetail.Item>
                    </li>
                  )}
                </For>
              </ul>
            </ListDetail.List>
          </Splitter.Panel>
          <Splitter.Separator class="list-detail-separator" />
          <Splitter.Panel value="detail" aria-label="Message" class="list-detail-detail-panel">
            <ListDetail.Detail class="list-detail-detail" {...play('Detail')}>
              <ListDetail.Back class="list-detail-back" {...play('Back')}>
                Back
              </ListDetail.Back>
              {mail() ? (
                <>
                  <ListDetail.Title class="list-detail-title" {...play('Title')}>
                    {mail()?.subject}
                  </ListDetail.Title>
                  <p class="list-detail-body">{mail()?.text}</p>
                </>
              ) : null}
              <ListDetail.Empty class="list-detail-empty" {...play('Empty')}>
                Pick a message.
              </ListDetail.Empty>
            </ListDetail.Detail>
          </Splitter.Panel>
        </Splitter.Root>
      </ListDetail.Root>
    </div>
  )
}
