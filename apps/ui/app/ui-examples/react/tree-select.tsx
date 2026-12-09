import type * as React from 'react'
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
} from '@/components/ui/tree-select'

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

function renderNodes(values: string[]): React.ReactNode {
  return values.map((value) => (
    <TreeSelectItem key={value} value={value}>
      <TreeSelectItemContent>
        <TreeSelectItemToggle keepMounted />
        <TreeSelectItemText>{labels[value]}</TreeSelectItemText>
      </TreeSelectItemContent>
      {children[value] ? <TreeSelectGroup>{renderNodes(children[value])}</TreeSelectGroup> : null}
    </TreeSelectItem>
  ))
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
      <TreeSelectTrigger aria-label="Folder" className="w-56">
        <TreeSelectValue placeholder="Choose a folder" />
      </TreeSelectTrigger>
      <TreeSelectPortal>
        <TreeSelectPositioner>
          <TreeSelectPopup>
            <TreeSelectInput placeholder="Search folders" aria-label="Search folders" />
            <TreeSelectTree aria-label="Folders">{renderNodes(roots)}</TreeSelectTree>
            <TreeSelectEmpty>No folders found.</TreeSelectEmpty>
          </TreeSelectPopup>
        </TreeSelectPositioner>
      </TreeSelectPortal>
    </TreeSelect>
  )
}
