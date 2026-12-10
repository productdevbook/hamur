import type * as React from 'react'
import {
  makeEventPreventable,
  mergeClassNames,
  mergeProps as coreMergeProps,
  mergePropsN as coreMergePropsN,
} from '@hamur/ui-core'
import type { WithBaseUIEvent } from '../internals/types'

type PropsOf<T extends React.ElementType> = WithBaseUIEvent<React.ComponentPropsWithRef<T>>
type InputProps<T extends React.ElementType> =
  | PropsOf<T>
  | ((otherProps: PropsOf<T>) => PropsOf<T>)
  | undefined

export const mergeProps = coreMergeProps as <T extends React.ElementType>(
  ...props: InputProps<T>[]
) => PropsOf<T>
export const mergePropsN = coreMergePropsN as <T extends React.ElementType>(
  props: InputProps<T>[],
) => PropsOf<T>
export { makeEventPreventable, mergeClassNames }
