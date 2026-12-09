import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

/** The parts only a floating panel has need its Root: Dialog's instance of the family is not one. */
function requireFloatingPanel() {
  const instance = useInstance('dialog')
  if (instance?.primitive.name !== 'floating-panel') {
    throw new Error(
      'Base UI: FloatingPanelRootContext is missing. FloatingPanel parts must be placed within <FloatingPanel.Root>.',
    )
  }
  return instance
}

export function useFloatingPanelPopup(slotProps: () => Props, restProps: () => Props) {
  requireFloatingPanel()
  return { slot: slotProps, rest: restProps }
}

export function useFloatingPanelPart(slotProps: () => Props, restProps: () => Props) {
  requireFloatingPanel()
  return { slot: slotProps, rest: restProps }
}

/** A toggle (Maximize or Minimize): keyed, and named by the author's `aria-label` or `aria-labelledby` over `labels`. */
export function useFloatingPanelToggle(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
) {
  requireFloatingPanel()
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      'aria-label': restProps()['aria-label'],
      'aria-labelledby': restProps()['aria-labelledby'],
    }),
    rest: restProps,
  }
}
