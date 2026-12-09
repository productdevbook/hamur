'use client'
import * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

const Context = instanceContext(floatingPanelPrimitive)

export interface FloatingPanelToggleState {
  /**
   * Whether the toggle's stage is the current one.
   */
  pressed: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FloatingPanelToggleProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FloatingPanelToggleState> {}

/** Maximize and Minimize: a toggle button for one stage, named by its text or by `labels`. */
export function useFloatingPanelToggle(
  kind: 'maximize' | 'minimize',
  props: FloatingPanelToggleProps & { ref?: React.Ref<HTMLButtonElement> | undefined },
) {
  const instance = useRootInstance(Context, 'FloatingPanel')
  const partKey = React.useId()
  const text = getChildrenText(props.children)
  return usePart(instance, kind, { ...props, partKey, text }, floatingPanelTags[kind])
}

function getChildrenText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(getChildrenText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode; 'aria-hidden'?: unknown }>(children)) {
    const hidden = children.props['aria-hidden']
    return hidden === true || hidden === 'true' ? '' : getChildrenText(children.props.children)
  }
  return ''
}
