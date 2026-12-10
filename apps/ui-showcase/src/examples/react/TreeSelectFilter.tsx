import type * as React from 'react'
import { TreeSelect } from '@hamur/ui-react/tree-select'
import { play } from '../play'

const labels: Record<string, string> = {
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  munich: 'Munich',
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
}
const children: Record<string, string[]> = {
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
}
const roots = ['europe', 'asia']

function renderNodes(values: string[]): React.ReactNode {
  return values.map((value) => (
    <TreeSelect.Item key={value} value={value} className="tree-item" {...play('Item')}>
      <TreeSelect.ItemContent className="tree-row" {...play('ItemContent')}>
        <TreeSelect.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </TreeSelect.ItemToggle>
        <TreeSelect.ItemText className="tree-text" {...play('ItemText')}>
          {labels[value]}
        </TreeSelect.ItemText>
      </TreeSelect.ItemContent>
      {children[value] ? (
        <TreeSelect.Group className="tree-group" {...play('Group')}>
          {renderNodes(children[value])}
        </TreeSelect.Group>
      ) : null}
    </TreeSelect.Item>
  ))
}

export default function TreeSelectFilterExample() {
  return (
    // Typing keeps the matching rows and their ancestors, and opens the branches that hold a match.
    <TreeSelect.Root
      items={roots}
      getItemChildren={(value: string) => children[value]}
      itemToStringLabel={(value: string) => labels[value]}
      {...play('Root')}
    >
      <div className="field">
        <div id="tree-select-filter-label" className="select-label">
          City
        </div>
        <TreeSelect.Trigger
          className="select"
          aria-labelledby="tree-select-filter-label"
          {...play('Trigger')}
        >
          <TreeSelect.Value
            className="select-value"
            placeholder="Choose a city"
            {...play('Value')}
          />
          <TreeSelect.Icon className="select-icon" {...play('Icon')} />
        </TreeSelect.Trigger>
      </div>
      <TreeSelect.Portal {...play('Portal')}>
        <TreeSelect.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <TreeSelect.Popup className="select-popup tree-select-popup" {...play('Popup')}>
            <TreeSelect.Input
              className="input tree-select-input"
              placeholder="Search places"
              aria-label="Search places"
              {...play('Input')}
            />
            <TreeSelect.Tree
              className="tree tree-select-tree"
              aria-label="Places"
              {...play('Tree')}
            >
              {renderNodes(roots)}
            </TreeSelect.Tree>
            <TreeSelect.Empty className="tree-select-empty" {...play('Empty')}>
              No places found
            </TreeSelect.Empty>
            <TreeSelect.Status className="tree-select-status" {...play('Status')} />
          </TreeSelect.Popup>
        </TreeSelect.Positioner>
      </TreeSelect.Portal>
    </TreeSelect.Root>
  )
}
