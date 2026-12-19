import { createSignal, For } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { play } from './_play'

const files = ['report.pdf', 'budget.xlsx', 'notes.txt']

export default function CheckboxIndeterminateExample() {
  const [selected, setSelected] = createSignal(['budget.xlsx'])
  const all = () => selected().length === files.length
  return (
    <div class="stack">
      <div class="checkbox-tree">
        <label class="row">
          <Checkbox.Root
            aria-label="Select all"
            class="checkbox"
            checked={all()}
            indeterminate={selected().length > 0 && !all()}
            {...play('Root', {
              onCheckedChange: (next: boolean) => setSelected(next ? [...files] : []),
            })}
          >
            <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
              <span class="checkbox-check">✓</span>
              <span class="checkbox-dash">–</span>
            </Checkbox.Indicator>
          </Checkbox.Root>
          Select all
        </label>
        <For each={files}>
          {(file) => (
            <label class="row nested">
              <Checkbox.Root
                aria-label={file}
                class="checkbox"
                checked={selected().includes(file)}
                {...play('Root', {
                  onCheckedChange: (next: boolean) =>
                    setSelected((current) =>
                      next ? [...current, file] : current.filter((name) => name !== file),
                    ),
                })}
              >
                <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
                  ✓
                </Checkbox.Indicator>
              </Checkbox.Root>
              {file}
            </label>
          )}
        </For>
      </div>
      <p class="muted">
        {selected().length} of {files.length} selected
      </p>
    </div>
  )
}
