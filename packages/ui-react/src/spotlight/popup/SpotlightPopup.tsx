'use client'
import type * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import {
  createSpotlightCommandOptions,
  spotlightCommandPrimitive,
  spotlightCommandTags,
  spotlightPrimitive,
  spotlightTags,
} from '@hamur/ui-dom/spotlight'
import type { InteractionType } from '@hamur/ui-utils/useEnhancedClickHandler'
import { instanceContext, memo, useRootInstance, useSelect } from '../../internals/primitive'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { comboboxRootCapability } from '../../combobox/root/comboboxRootCapability'

const Popup = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight').Popup
const Command = popupParts(
  spotlightCommandPrimitive,
  spotlightCommandTags,
  'Spotlight',
  comboboxRootCapability(autocompleteKind),
).Root
const selectorOf = memo(createSpotlightCommandOptions)

/**
 * A container for the spotlight contents: the dialog, which holds the search input and the list.
 * Renders a `<div>` element.
 */
export function SpotlightPopup(
  props: SpotlightPopup.Props & React.RefAttributes<HTMLDivElement>,
): React.JSX.Element {
  const instance = useRootInstance(instanceContext(spotlightPrimitive), 'Spotlight')
  const options = useSelect(instance, selectorOf(instance as AnyInstance))
  const id = useBaseUiId()
  return (
    <Popup {...props}>
      <Command {...options} id={id}>
        {props.children}
      </Command>
    </Popup>
  )
}

export interface SpotlightPopupProps extends BaseUIComponentProps<'div', SpotlightPopupState> {
  /**
   * Determines the element to focus when the spotlight is opened.
   * By default, focus moves to `Spotlight.Input`, whichever way the spotlight was opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus to the input.
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` or `null` to focus the input, or `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((openType: InteractionType) => boolean | HTMLElement | null | void)
    | undefined
  /**
   * Determines the element to focus when the spotlight is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((closeType: InteractionType) => boolean | HTMLElement | null | void)
    | undefined
}

export interface SpotlightPopupState {
  /**
   * Whether the spotlight is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the spotlight is nested within a parent dialog.
   */
  nested: boolean
  /**
   * Whether the spotlight has nested dialogs open.
   */
  nestedDialogOpen: boolean
}

export namespace SpotlightPopup {
  export type Props = SpotlightPopupProps
  export type State = SpotlightPopupState
}
