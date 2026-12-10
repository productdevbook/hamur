'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { cascaderApi, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderItemRowContext } from '../item/CascaderItemContext'

const selectRevision = (state: { revision: number }) => state.revision

/**
 * The item's text: its label, or its path in the search results.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderItemText = withCascaderRoot(
  'ItemText',
  function CascaderItemText(componentProps: CascaderItemText.Props) {
    const instance = useCascaderInstance()
    const row = React.useContext(CascaderItemRowContext)
    const partKey = React.useId()
    useSelect(instance, selectRevision)
    const children =
      componentProps.children ??
      (row
        ? cascaderApi(instance).controller.getItemText(row.value, Boolean(row.column?.results))
        : null)
    return usePart(
      instance,
      'itemText',
      { ...componentProps, partKey, row, children } as UsePartProps,
      'span',
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderItemText.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CascaderItemTextState {}

export interface CascaderItemTextProps extends BaseUIComponentProps<
  'span',
  CascaderItemTextState
> {}

export namespace CascaderItemText {
  export type State = CascaderItemTextState
  export type Props = CascaderItemTextProps
}
