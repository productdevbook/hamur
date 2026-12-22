import { createSignal, For } from 'solid-js'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { Log } from '@hamur/ui-solid/log'

const install = Array.from({ length: 16 }, (_, index) => `Downloaded package ${index + 1} of 16`)

export default function LogGroupsExample() {
  const [count, setCount] = createSignal(12)
  return (
    <div class="stack">
      <Log.Root class="log-box" announce="count">
        <Log.Viewport class="log-viewport log-mono" aria-label="Job output">
          <Log.Content>
            <Collapsible.Root defaultOpen>
              <Collapsible.Trigger class="log-group">Install</Collapsible.Trigger>
              <Collapsible.Panel hiddenUntilFound>
                <For each={install}>{(line) => <Log.Item class="log-line">{line}</Log.Item>}</For>
              </Collapsible.Panel>
            </Collapsible.Root>
            <Collapsible.Root defaultOpen>
              <Collapsible.Trigger class="log-group">Test</Collapsible.Trigger>
              <Collapsible.Panel hiddenUntilFound>
                <For each={Array.from({ length: count() }, (_, index) => index)}>
                  {(index) => <Log.Item class="log-line">Test {index + 1} of 40 passed</Log.Item>}
                </For>
              </Collapsible.Panel>
            </Collapsible.Root>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button log-jump" />
        <Log.Status />
      </Log.Root>
      <button type="button" class="button" onClick={() => setCount(count() + 1)}>
        Add a test line
      </button>
    </div>
  )
}
