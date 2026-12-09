import { getContext, setContext } from 'svelte'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { useDirection } from './direction.svelte'
import { useSelect, usePart } from './primitive.svelte'
import {
  componentOf,
  requireInstance,
  usePopupPopup,
  usePopupRoot,
  within,
} from './primitive-popup.svelte'
import { provideFloatingNode, useFloatingParentNodeId } from './tree.svelte'

type Props = Record<string, any>
type PartOptions = Parameters<typeof usePart>[4]

export const useAnchoredPopupRoot = <P extends Primitive>(
  primitive: P,
  options: () => Props,
  uid: string,
) => usePopupRoot(primitive, options, uid, useDirection)

function requirePlacement(name: string) {
  if (getContext(within(name)) !== 'positioner') {
    const component = componentOf({ name })
    throw new Error(
      `Base UI: ${component}PositionerContext is missing. ` +
        `${component}Positioner parts must be placed within <${component}.Positioner>.`,
    )
  }
}

export function usePopupPositioner(
  name: string,
  uid: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: PartOptions = {},
) {
  const capability = (
    requireInstance(name).primitive.capabilities as { popup?: { tree?: boolean } }
  ).popup
  const inTree = capability?.tree !== false
  const parentId = useFloatingParentNodeId()
  const nodeId = `${uid}-node`
  if (inTree) provideFloatingNode(() => nodeId)
  setContext(within(name), 'positioner')
  return usePart(
    name,
    'positioner',
    () => ({ ...slotProps(), nodeId: inTree ? nodeId : undefined, parentId }),
    restProps,
    options,
  )
}

export function useAnchoredPopup(
  name: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: PartOptions = {},
) {
  requireInstance(name)
  requirePlacement(name)
  return usePopupPopup(name, slotProps, restProps, options)
}

export function usePopupViewport(name: string) {
  const instance = requireInstance(name)
  requirePlacement(name)
  const view = useSelect(
    instance,
    (state) => `${state.viewportStarting ? '+' : ''}${state.viewportKey}`,
  )
  return {
    get key() {
      return view.value.replace('+', '')
    },
    get starting() {
      return view.value.startsWith('+')
    },
  }
}
