import { For } from 'solid-js'
import { Popover } from '@hamur/ui-solid/popover'
import { TruncatedText } from '@hamur/ui-solid/truncated-text'

const RECORDS = [
  'Annual report of the cooperative, with the auditor’s notes',
  'Delivery schedule for the week after the public holiday',
  'Minutes of the residents’ meeting about the new courtyard',
]

export default function TruncatedTextPopoverExample() {
  return (
    <ul class="truncated-text-records">
      <For each={RECORDS}>
        {(record) => (
          <li class="truncated-text-record">
            <div class="truncated-text-record-name">
              <TruncatedText.Root>
                <TruncatedText.Text class="truncated-text-line">{record}</TruncatedText.Text>
                <TruncatedText.Portal>
                  <TruncatedText.Positioner sideOffset={8}>
                    <TruncatedText.Popup class="truncated-text-popup" />
                  </TruncatedText.Positioner>
                </TruncatedText.Portal>
              </TruncatedText.Root>
            </div>
            <Popover.Root>
              <Popover.Trigger class="button" aria-label={`Details of ${record}`}>
                Details
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={8}>
                  <Popover.Popup class="truncated-text-popup truncated-text-record-popup">
                    <Popover.Title class="popover-title">Full name</Popover.Title>
                    <Popover.Description class="muted">{record}</Popover.Description>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </li>
        )}
      </For>
    </ul>
  )
}
