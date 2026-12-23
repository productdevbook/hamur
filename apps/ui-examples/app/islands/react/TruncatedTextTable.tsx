import { Tooltip } from '@hamur/ui-react/tooltip'
import { TruncatedText } from '@hamur/ui-react/truncated-text'

const FILES = [
  { name: 'Quarterly revenue report, northern region.pdf', key: 'upload_51Hq2eZvKYlo2C8aN4fXb7Qd' },
  { name: 'Onboarding checklist for new warehouse staff.docx', key: 'upload_9TmR4pLw0aXyB6uKe3NsVg1c' },
  { name: 'Logo.svg', key: 'upload_2JdF8hMq5rTzW7nCx1PbLk4y' },
]

export default function TruncatedTextTableExample() {
  return (
    <Tooltip.Provider>
      <table className="truncated-text-table">
        <thead>
          <tr>
            <th scope="col">File</th>
            <th scope="col">Key</th>
          </tr>
        </thead>
        <tbody>
          {FILES.map((file) => (
            <tr key={file.key}>
              <td>
                <a className="truncated-text-link" href="#truncated-text-table">
                  <TruncatedText.Root>
                    <TruncatedText.Text>{file.name}</TruncatedText.Text>
                    <TruncatedText.Portal>
                      <TruncatedText.Positioner sideOffset={8}>
                        <TruncatedText.Popup className="truncated-text-popup" />
                      </TruncatedText.Positioner>
                    </TruncatedText.Portal>
                  </TruncatedText.Root>
                </a>
              </td>
              <td>
                <TruncatedText.Root truncate="middle" endLength={4}>
                  <TruncatedText.Text className="truncated-text-line">{file.key}</TruncatedText.Text>
                  <TruncatedText.Portal>
                    <TruncatedText.Positioner sideOffset={8}>
                      <TruncatedText.Popup className="truncated-text-popup" />
                    </TruncatedText.Positioner>
                  </TruncatedText.Portal>
                </TruncatedText.Root>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Tooltip.Provider>
  )
}
