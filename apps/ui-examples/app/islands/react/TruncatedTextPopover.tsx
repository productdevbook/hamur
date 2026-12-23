import { Popover } from '@hamur/ui-react/popover'
import { TruncatedText } from '@hamur/ui-react/truncated-text'

const RECORDS = [
  'Annual report of the cooperative, with the auditor’s notes',
  'Delivery schedule for the week after the public holiday',
  'Minutes of the residents’ meeting about the new courtyard',
]

export default function TruncatedTextPopoverExample() {
  return (
    <ul className="truncated-text-records">
      {RECORDS.map((record) => (
        <li key={record} className="truncated-text-record">
          <div className="truncated-text-record-name">
            <TruncatedText.Root>
              <TruncatedText.Text className="truncated-text-line">{record}</TruncatedText.Text>
              <TruncatedText.Portal>
                <TruncatedText.Positioner sideOffset={8}>
                  <TruncatedText.Popup className="truncated-text-popup" />
                </TruncatedText.Positioner>
              </TruncatedText.Portal>
            </TruncatedText.Root>
          </div>
          <Popover.Root>
            <Popover.Trigger className="button" aria-label={`Details of ${record}`}>
              Details
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner sideOffset={8}>
                <Popover.Popup className="truncated-text-popup truncated-text-record-popup">
                  <Popover.Title className="popover-title">Full name</Popover.Title>
                  <Popover.Description className="muted">{record}</Popover.Description>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </li>
      ))}
    </ul>
  )
}
