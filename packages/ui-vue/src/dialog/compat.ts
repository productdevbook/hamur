import { defineComponent, h, inject } from 'vue'
import type { ExtractPropTypes, PropType, SetupContext } from 'vue'
import { alertDialogPrimitive, dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import type { DialogHandle } from '@hamur/ui-dom/dialog'
import { popupParts, PortalKeepMountedKey } from '../primitive-popup'
import type { DialogChangeEventDetails } from './index'

/** The props of an AlertDialog root: a Dialog root's without `modal` and `disablePointerDismissal`. */
export const alertDialogRootProps = {
  open: { type: Boolean, default: undefined },
  defaultOpen: { type: Boolean, default: false },
  actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
  handle: { type: Object as PropType<DialogHandle<any>>, default: undefined },
  triggerId: { type: String as PropType<string | null>, default: undefined },
  defaultTriggerId: { type: String as PropType<string | null>, default: null },
}

const dialogRootProps = {
  ...alertDialogRootProps,
  modal: {
    type: [Boolean, String] as PropType<boolean | 'trap-focus'>,
    default: true,
  },
  disablePointerDismissal: {
    type: Boolean,
    default: false,
  },
}

export const dialogRootEmits = {
  'update:open': (_open: boolean) => true,
  openChange: (_open: boolean, _details: DialogChangeEventDetails) => true,
  openChangeComplete: (_open: boolean) => true,
}

type SetupProps = Readonly<ExtractPropTypes<typeof alertDialogRootProps>> & {
  readonly modal?: boolean | 'trap-focus'
  readonly disablePointerDismissal?: boolean
}

/** Whether the enclosing `Dialog.Portal` keeps its popup mounted; throws outside a Portal. */
export function useDialogPortalContext() {
  const value = inject(PortalKeepMountedKey, undefined)
  if (value === undefined) throw new Error('Base UI: <Dialog.Portal> is missing.')
  return value
}

/**
 * Sets up the root of a Dialog or an AlertDialog (`alert`): the render function of the root part
 * given the props, the emits and the slots of a component that wraps it.
 */
export function setupDialogRoot(
  props: SetupProps,
  { emit, slots }: SetupContext<typeof dialogRootEmits>,
  alert: boolean,
) {
  const parts = alert
    ? popupParts(alertDialogPrimitive, dialogTags, 'Dialog')
    : popupParts(dialogPrimitive, dialogTags, 'Dialog')
  const Root = parts.Root as any
  return () =>
    h(
      Root,
      {
        open: props.open,
        defaultOpen: props.defaultOpen,
        actionsRef: props.actionsRef,
        handle: props.handle,
        triggerId: props.triggerId,
        defaultTriggerId: props.defaultTriggerId,
        ...(alert
          ? {}
          : { modal: props.modal, disablePointerDismissal: props.disablePointerDismissal }),
        onOpenChange: (open: boolean, details: DialogChangeEventDetails) =>
          emit('openChange', open, details),
        onOpenChangeComplete: (open: boolean) => emit('openChangeComplete', open),
        'onUpdate:open': (open: boolean) => emit('update:open', open),
      },
      slots.default ? { default: slots.default } : undefined,
    )
}

/** Builds the root of a Dialog. */
export function createDialogRoot(name: string) {
  return defineComponent({
    name,
    props: dialogRootProps,
    emits: dialogRootEmits,
    setup: (props, context) => setupDialogRoot(props, context, false),
  })
}
