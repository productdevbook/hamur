import type { JSX } from '@solidjs/web'
import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { TreeSelect } from '@hamur/ui-solid/tree-select'
import { play } from '../play'

const labels: Record<string, string> = {
  americas: 'Americas',
  canada: 'Canada',
  mexico: 'Mexico',
  emea: 'EMEA',
  ireland: 'Ireland',
  kenya: 'Kenya',
  apac: 'APAC',
  australia: 'Australia',
  singapore: 'Singapore',
}
const children: Record<string, string[]> = {
  americas: ['canada', 'mexico'],
  emea: ['ireland', 'kenya'],
  apac: ['australia', 'singapore'],
}
const roots = ['americas', 'emea', 'apac']

function Nodes(props: { values: string[] }): JSX.Element {
  return (
    <For each={props.values}>
      {(value) => (
        <TreeSelect.Item value={value} class="tree-item" {...play('Item')}>
          <TreeSelect.ItemContent class="tree-row" {...play('ItemContent')}>
            <TreeSelect.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </TreeSelect.ItemToggle>
            <TreeSelect.ItemIndicator keepMounted class="tree-check" {...play('ItemIndicator')}>
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                <path class="tree-check-dash" d="M4 8h8" />
              </svg>
            </TreeSelect.ItemIndicator>
            <TreeSelect.ItemText class="tree-text" {...play('ItemText')}>
              {labels[value]}
            </TreeSelect.ItemText>
          </TreeSelect.ItemContent>
          <Show when={children[value]}>
            {(list) => (
              <TreeSelect.Group class="tree-group" {...play('Group')}>
                <Nodes values={list()} />
              </TreeSelect.Group>
            )}
          </Show>
        </TreeSelect.Item>
      )}
    </For>
  )
}

export default function TreeSelectFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        // A multiple tree select submits one entry per value: regions=canada&regions=mexico.
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="regions" class="field">
        <Field.Label class="select-label">Regions</Field.Label>
        <TreeSelect.Root
          multiple
          cascade
          cascadeValue="leaves"
          required
          items={roots}
          getItemChildren={(value: string) => children[value]}
          itemToStringLabel={(value: string) => labels[value]}
          defaultExpanded={roots}
          {...play('Root')}
        >
          <div class="tree-select-row">
            <TreeSelect.Trigger class="select" {...play('Trigger')}>
              <TreeSelect.Value
                class="select-value"
                placeholder="Choose regions"
                {...play('Value')}
              />
              <TreeSelect.Icon class="select-icon" {...play('Icon')} />
            </TreeSelect.Trigger>
            <TreeSelect.Clear
              class="tree-select-clear"
              aria-label="Clear regions"
              {...play('Clear')}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </TreeSelect.Clear>
          </div>
          <TreeSelect.Portal {...play('Portal')}>
            <TreeSelect.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
              <TreeSelect.Popup class="select-popup tree-select-popup" {...play('Popup')}>
                <TreeSelect.Tree
                  class="tree tree-select-tree"
                  aria-label="Regions"
                  {...play('Tree')}
                >
                  <Nodes values={roots} />
                </TreeSelect.Tree>
              </TreeSelect.Popup>
            </TreeSelect.Positioner>
          </TreeSelect.Portal>
        </TreeSelect.Root>
        <Field.Error class="error" />
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
