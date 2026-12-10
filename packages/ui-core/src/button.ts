import type { PartTree } from './primitive'
import { stateActionRunner } from './action'
import type { ActionDetails } from './action'
import { createGenericEventDetails, dispatchClickWithModifiers, REASONS } from './events'
import { HELD, defineOptions, definePrimitive, opt, pressable } from './primitive'
import type { ChangeAction, Context, ResolvedOptions } from './primitive'
import { mergePropsInto, prepareEvent } from './props'
import type { Props } from './props'

export interface ButtonOptions {
  disabled?: boolean | undefined
  native?: boolean | undefined
  composite?: boolean | undefined
  focusableWhenDisabled?: boolean | undefined
  tabIndex?: number | undefined
}

const isButton = (element: Element) => element.tagName === 'BUTTON'
const isLink = (element: Element) =>
  element.tagName === 'A' && Boolean((element as HTMLAnchorElement).href)

// Allow tabbing away from focusableWhenDisabled elements. The key handler only acts on a disabled
// element that stays focusable, so it is one of two shared functions instead of a closure per call.
function preventKeysButTab(event: any) {
  if (event.key !== 'Tab') {
    event.preventDefault()
  }
}
function ignoreKeys() {}

export function getFocusableWhenDisabledProps(options: {
  focusableWhenDisabled?: boolean | undefined
  disabled: boolean
  composite?: boolean | undefined
  tabIndex?: number | undefined
  isNativeButton: boolean
}): Props {
  const { focusableWhenDisabled, disabled, composite = false } = options
  const { tabIndex = 0, isNativeButton } = options
  const isFocusableComposite = composite && focusableWhenDisabled !== false
  const isNonFocusableComposite = composite && focusableWhenDisabled === false

  // Unset keys, never `undefined`, so subsequently merged props can set them.
  const props: Props = {
    onKeyDown: disabled && focusableWhenDisabled ? preventKeysButTab : ignoreKeys,
  }
  if (!composite) {
    props.tabIndex = tabIndex
    if (!isNativeButton && disabled) {
      props.tabIndex = focusableWhenDisabled ? tabIndex : -1
    }
  }
  if (
    (isNativeButton && (focusableWhenDisabled || isFocusableComposite)) ||
    (!isNativeButton && disabled)
  ) {
    props['aria-disabled'] = disabled
  }
  if (isNativeButton && (!focusableWhenDisabled || isNonFocusableComposite)) {
    props.disabled = disabled
  }
  return props
}

// The external handlers the button's own handlers call, which are not merged a second time.
function isButtonHandler(key: string) {
  return (
    key === 'onClick' ||
    key === 'onMouseDown' ||
    key === 'onKeyUp' ||
    key === 'onKeyDown' ||
    key === 'onPointerDown'
  )
}

/**
 * Wraps the props of an element acting as a button.
 *
 * The result is `mergeProps(ownHandlers, typeOrRole, focusableProps, otherExternal)`, built
 * directly: the own handlers make the event preventable themselves (what `mergeProps` wraps a
 * first input's handlers for), and the external props are merged without first copying them
 * minus the handlers. Every item of a popup runs this, so the saved copies and wrappers count.
 */
export function getButtonProps(
  options: ButtonOptions,
  focusableProps: Props,
  external: Props = {},
): Props {
  const { disabled = false, native = true, composite = false } = options
  const { onClick, onMouseDown, onKeyUp, onKeyDown, onPointerDown } = external

  const merged: Props = {
    onClick(event: any) {
      prepareEvent(event)
      if (disabled) {
        event.preventDefault()
        return
      }
      onClick?.(event)
    },
    onMouseDown(event: any) {
      prepareEvent(event)
      if (!disabled) {
        onMouseDown?.(event)
      }
    },
    onKeyDown(event: any) {
      prepareEvent(event)
      if (disabled) {
        return
      }
      onKeyDown?.(event)
      if (event.baseUIHandlerPrevented) {
        return
      }

      const target = event.currentTarget as Element
      const isCurrent = event.target === target
      const space = event.key === ' '
      const enter = event.key === 'Enter'
      const link = !native && isLink(target)
      const role = target.getAttribute('role')

      if (isCurrent && composite && space) {
        if (
          event.defaultPrevented &&
          (role?.startsWith('menuitem') || role === 'option' || role === 'gridcell')
        ) {
          return
        }
        event.preventDefault()
        if (!native || isButton(target)) {
          event.preventBaseUIHandler()
          dispatchClickWithModifiers(target, event)
        }
        return
      }

      const shouldClick = isCurrent && (native ? isButton(target) : !link)
      if (!shouldClick || native || (!space && !enter)) {
        if (isCurrent && link && space) {
          event.preventDefault()
        }
        return
      }
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      if (enter) {
        event.preventBaseUIHandler()
        dispatchClickWithModifiers(target, event)
      }
    },
    onKeyUp(event: any) {
      prepareEvent(event)
      if (disabled) {
        return
      }
      onKeyUp?.(event)
      const isCurrent = event.target === event.currentTarget
      if (isCurrent && native && composite && isButton(event.currentTarget) && event.key === ' ') {
        event.preventDefault()
        return
      }
      if (event.baseUIHandlerPrevented) {
        return
      }
      if (isCurrent && !native && !composite && !event.defaultPrevented && event.key === ' ') {
        event.preventBaseUIHandler()
        dispatchClickWithModifiers(event.currentTarget, event)
      }
    },
    onPointerDown(event: any) {
      prepareEvent(event)
      if (disabled) {
        event.preventDefault()
        return
      }
      onPointerDown?.(event)
    },
  }
  if (native) {
    merged.type = 'button'
  } else {
    merged.role = 'button'
  }
  const withFocusable = mergePropsInto(merged, focusableProps)
  // Destructured, a function has none of the props to merge.
  return typeof external === 'function'
    ? withFocusable
    : mergePropsInto(withFocusable, external, isButtonHandler)
}

export interface ButtonState {
  disabled: boolean
  /** Whether a `clickAction` run is pending. */
  pending: boolean
  /** The reason the last `clickAction` run failed, until the next click starts. */
  actionError: unknown
}

/** What `clickAction` receives besides the click: its details, with the run's `signal`. */
export interface ButtonClickDetails {
  reason: typeof REASONS.none
  event: Event
}

// Every adapter reaches `getButtonProps` through the core barrel; the annotations keep the kernel
// out of their bundles.
const buttonOptions = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the button should ignore user interaction.',
  }),
  focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the button should be focusable when disabled.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
  clickAction: /* @__PURE__ */ opt.value<ChangeAction<Event, ButtonClickDetails>>({
    action: true,
    doc: 'An async function run on click, after `onClick`, with the click event and its details, which carry a `signal`. While its promise is pending, the button has `data-pending`, `aria-disabled` and ignores further clicks, and stays focusable.',
  }),
  onActionError: /* @__PURE__ */ opt.value<(error: unknown, details: ButtonClickDetails) => void>({
    doc: 'Called with the reason when `clickAction` fails. Without it, the error is reported with `reportError`.',
  }),
})

type ButtonFlags = ResolvedOptions<typeof buttonOptions>
type ButtonCtx = Context<typeof buttonOptions, { pending: boolean; actionError: unknown }>

export interface ButtonApi {
  /** Runs `clickAction` for a click that was not prevented. */
  click(event: Event): void
}

/** Button as a primitive (01 · The primitive): one pressable part and its `disabled` state. */
export const buttonPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'button',
  options: buttonOptions,
  state: () => ({ pending: false, actionError: undefined as unknown }),
  uses: [
    /* @__PURE__ */ pressable({
      disabled: (_: unknown, options: ButtonFlags) => options.disabled,
      native: (options: ButtonFlags) => options.nativeButton,
      focusableWhenDisabled: (options: ButtonFlags) => options.focusableWhenDisabled,
      busy: (state: unknown) => (state as { pending: boolean }).pending,
    }),
  ],
  api: (context: ButtonCtx): ButtonApi => ({
    click(event) {
      const details = createGenericEventDetails(REASONS.none, event) as ActionDetails<any>
      stateActionRunner<Event>(context, 'block', () => context.options.clickAction).request(
        event,
        details,
      )
    },
  }),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-disabled': (_, options) => (options.disabled ? '' : undefined),
        'data-pending': (state) => (state.pending ? '' : undefined),
      },
      press: ({ api }, event) => {
        if (!event.defaultPrevented) api.click(event)
      },
      state: (state, options) =>
        Object.assign(
          { disabled: options.disabled, pending: state.pending, actionError: state.actionError },
          { [HELD]: options.disabled || state.pending },
        ) as ButtonState,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const buttonTags = { root: 'button' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const buttonDocs = {
  component: 'Button',
  source: 'packages/ui-core/src/button.ts',
  parts: {
    Button: {
      slot: 'root',
      export: 'Button',
      description:
        'A button component that can be used to trigger actions.\nRenders a `<button>` element.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the button is disabled.',
        'data-pending': 'Present while a `clickAction` run is pending.',
      },
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
  },
}

export const buttonTree: PartTree = {
  component: 'Button',
  root: {
    part: 'Button',
    options: true,
    bind: { nativeButton: { from: 'nativeButton', omit: true } },
    render: { element: 'span', when: 'nativeButton=false' },
    children: ['Save'],
  },
}
