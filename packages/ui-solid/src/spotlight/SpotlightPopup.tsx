import { createComponent, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import {
  createSpotlightCommandOptions,
  spotlightCommandPrimitive,
  spotlightCommandTags,
  spotlightPrimitive,
  spotlightTags,
} from '@hamur/ui-dom/spotlight'
import { comboboxRoot, fieldIdentity } from '../combobox/ComboboxRoot'
import { popupParts } from '../internals/primitive-popup'
import type { PartProps } from '../internals/primitive-popup'
import { useRootInstance, useSelect } from '../internals/primitive'

type Props = Record<string, any>

const Popup = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight').Popup
const Command = popupParts(
  spotlightCommandPrimitive,
  spotlightCommandTags,
  'Spotlight',
  undefined,
  comboboxRoot(autocompleteKind),
  fieldIdentity,
).Root

export interface SpotlightPopupState {
  /** Whether the spotlight is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the spotlight is nested within a parent dialog. */
  nested: boolean
  /** Whether the spotlight has nested dialogs open. */
  nestedDialogOpen: boolean
}

export interface SpotlightPopupProps extends PartProps<SpotlightPopupState> {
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
  initialFocus?: any
  /**
   * Determines the element to focus when the spotlight is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the spotlight contents: the dialog, which holds the search input and the list.
 * Renders a `<div>` element.
 */
export function SpotlightPopup(props: SpotlightPopupProps): JSX.Element {
  const instance = useRootInstance(spotlightPrimitive, 'Spotlight')
  const options = useSelect(instance, createSpotlightCommandOptions(instance as AnyInstance))
  const command: Props = {}
  for (const key of Object.keys(untrack(options))) {
    Object.defineProperty(command, key, { enumerable: true, get: () => options()[key] })
  }
  return createComponent(
    Popup,
    merge(props, {
      get children() {
        return createComponent(
          Command,
          merge(command, {
            get children() {
              return props.children
            },
          }) as never,
        )
      },
    }) as never,
  )
}
