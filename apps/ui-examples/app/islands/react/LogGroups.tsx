import * as React from 'react'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Log } from '@hamur/ui-react/log'

const install = Array.from({ length: 16 }, (_, index) => `Downloaded package ${index + 1} of 16`)
const test = (index: number) => `Test ${index + 1} of 40 passed`

export default function LogGroupsExample() {
  const [count, setCount] = React.useState(12)
  return (
    <div className="stack">
      <Log.Root className="log-box" announce="count">
        <Log.Viewport className="log-viewport log-mono" aria-label="Job output">
          <Log.Content>
            <Collapsible.Root defaultOpen>
              <Collapsible.Trigger className="log-group">Install</Collapsible.Trigger>
              <Collapsible.Panel hiddenUntilFound>
                {install.map((line) => (
                  <Log.Item key={line} className="log-line">
                    {line}
                  </Log.Item>
                ))}
              </Collapsible.Panel>
            </Collapsible.Root>
            <Collapsible.Root defaultOpen>
              <Collapsible.Trigger className="log-group">Test</Collapsible.Trigger>
              <Collapsible.Panel hiddenUntilFound>
                {Array.from({ length: count }, (_, index) => (
                  <Log.Item key={index} className="log-line">
                    {test(index)}
                  </Log.Item>
                ))}
              </Collapsible.Panel>
            </Collapsible.Root>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd className="button log-jump" />
        <Log.Status />
      </Log.Root>
      <button type="button" className="button" onClick={() => setCount(count + 1)}>
        Add a test line
      </button>
    </div>
  )
}
