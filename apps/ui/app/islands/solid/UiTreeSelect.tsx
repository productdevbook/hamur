import type { JSX } from '@solidjs/web'
import {
  TreeSelect,
  TreeSelectEmpty,
  TreeSelectGroup,
  TreeSelectInput,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
} from '@hamur/ui/solid/tree-select'
import { For, Show } from 'solid-js'

const labels: Record<string, string> = {
  documents: 'Documents',
  work: 'Work',
  reports: 'Reports',
  slides: 'Slides',
  personal: 'Personal',
  pictures: 'Pictures',
  music: 'Music',
}
const children: Record<string, string[]> = {
  documents: ['work', 'personal'],
  work: ['reports', 'slides'],
}
const roots = ['documents', 'pictures', 'music']

function Nodes(props: { values: string[] }): JSX.Element {
  return (
    <For each={props.values}>
      {(value) => (
        <TreeSelectItem value={value}>
          <TreeSelectItemContent>
            <TreeSelectItemToggle keepMounted />
            <TreeSelectItemText>{labels[value]}</TreeSelectItemText>
          </TreeSelectItemContent>
          <Show when={children[value]}>
            {(list) => (
              <TreeSelectGroup>
                <Nodes values={list()} />
              </TreeSelectGroup>
            )}
          </Show>
        </TreeSelectItem>
      )}
    </For>
  )
}

// shadcn has no Tree Select; the content follows the headless Tree Select's demo.
export default function TreeSelectDemo() {
  return (
    <TreeSelect
      items={roots}
      getItemChildren={(value: string) => children[value]}
      itemToStringLabel={(value: string) => labels[value]}
      defaultValue="reports"
    >
      <TreeSelectTrigger aria-label="Folder" class="w-56">
        <TreeSelectValue placeholder="Choose a folder" />
      </TreeSelectTrigger>
      <TreeSelectPortal>
        <TreeSelectPositioner>
          <TreeSelectPopup>
            <TreeSelectInput placeholder="Search folders" aria-label="Search folders" />
            <TreeSelectTree aria-label="Folders">
              <Nodes values={roots} />
            </TreeSelectTree>
            <TreeSelectEmpty>No folders found.</TreeSelectEmpty>
          </TreeSelectPopup>
        </TreeSelectPositioner>
      </TreeSelectPortal>
    </TreeSelect>
  )
}
