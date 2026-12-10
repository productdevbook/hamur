'use client'
import * as React from 'react'
import {
  resolveSelectedLabel as resolveSelectedLabelCore,
  resolveSelectedLabels,
} from '@hamur/ui-core'
import type { Group, LabeledItem } from '@hamur/ui-core'

export {
  flattenLeafItems,
  hasNullItemLabel,
  isGroupedItems,
  stringifyAsLabel,
  stringifyAsValue,
} from '@hamur/ui-core'
export type { Group } from '@hamur/ui-core'

type ItemsInput =
  | Record<string, React.ReactNode>
  | ReadonlyArray<LabeledItem>
  | ReadonlyArray<Group<any>>
  | undefined

export function resolveSelectedLabel(
  value: any,
  items: ItemsInput,
  itemToStringLabel?: (item: any) => string,
): React.ReactNode {
  return resolveSelectedLabelCore(value, items, itemToStringLabel) as React.ReactNode
}

export function resolveMultipleLabels(
  values: any[],
  items: ItemsInput,
  itemToStringLabel?: (item: any) => string,
): React.ReactNode {
  return resolveSelectedLabels(values, items, itemToStringLabel).reduce<React.ReactNode[]>(
    (acc, label, index) => {
      if (index > 0) {
        acc.push(', ')
      }
      acc.push(<React.Fragment key={index}>{label as React.ReactNode}</React.Fragment>)
      return acc
    },
    [],
  )
}
