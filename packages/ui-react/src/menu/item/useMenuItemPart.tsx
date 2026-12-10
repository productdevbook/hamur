'use client'
import * as React from 'react'
import { menuTags } from '@hamur/ui-dom/menu'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import type { MenuRuntime } from '@hamur/ui-dom/popups/menuRuntime'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { MenuGroupContext, MenuGroupKeyContext } from '../group/MenuGroupContext'
import { MenuRadioGroupContext } from '../radio-group/MenuRadioGroupContext'
import {
  MenuInstanceContext,
  useMenuInstance,
  useMenuInstanceOrStandby,
  usePartKey,
} from '../root/MenuRoot'

type Props = Record<string, any>
type Slot = keyof typeof menuTags

/** Text of the rendered children, for an item a query hides: it has no element to read. */
function childrenText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(childrenText).join('')
  if (React.isValidElement(children)) {
    return childrenText((children.props as { children?: React.ReactNode }).children)
  }
  return ''
}

/** The item the indicators inside read: its key and its own `disabled`. */
export interface MenuItemIdentity {
  key: string
  disabled: boolean
}

/**
 * An item of the menu's list (`item`, `linkItem`, `checkboxItem`, `radioItem`), keyed by its id,
 * in the nearest group; `Context` gives the indicators inside the item's key.
 */
export function useMenuItemPart(
  slot: Slot,
  props: Props,
  Context?: React.Context<MenuItemIdentity | undefined>,
) {
  const instance = useMenuInstance()
  const key = usePartKey(props.id)
  const filterGroup = React.useContext(MenuGroupKeyContext)
  const disabled = Boolean(props.disabled)
  const identity = React.useMemo(() => ({ key, disabled }), [key, disabled])
  const text = childrenText(props.children ?? props.render)
  useIsoLayoutEffect(() => {
    ;(instance.api as MenuRuntime | null)?.itemChildrenText(key, text)
  }, [instance, key, text])
  const children = Context ? (
    <Context.Provider value={identity}>{props.children}</Context.Provider>
  ) : (
    props.children
  )
  return usePart(
    instance,
    slot,
    { ...props, children, partKey: key, filterGroup } as UsePartProps,
    menuTags[slot],
  )
}

/** A checkbox or radio item's indicator, mounted until its exit animation ends. */
export function useMenuIndicatorPart(slot: Slot, props: Props, item: MenuItemIdentity) {
  const instance = useMenuInstance()
  const select = React.useCallback(
    (state: { checked: { has(key: unknown): boolean } }) => state.checked.has(item.key),
    [item.key],
  )
  const checked = useSelect(instance, select)
  const { mounted, setMounted, transitionStatus } = useTransitionStatus(checked)
  const indicatorRef = React.useRef<HTMLSpanElement | null>(null)
  useOpenChangeComplete({
    batch: true,
    enabled: !checked,
    open: checked,
    ref: indicatorRef,
    onComplete() {
      if (!checked) setMounted(false)
    },
  })
  const own = {
    ...props,
    partKey: React.useId(),
    ref: useMergedRefs(props.ref, indicatorRef),
    item: item.key,
    disabled: item.disabled,
    keepMounted: Boolean(props.keepMounted) || mounted,
    transitionStatus,
  }
  return usePart(instance, slot, own, menuTags[slot])
}

/** A Group or RadioGroup: keyed, labelled by its GroupLabel, the group of the items inside. */
export function useMenuGroupPart(slot: 'group' | 'radioGroup', props: Props) {
  const instance = useMenuInstanceOrStandby()
  const key = usePartKey(undefined)
  const filterGroup = React.useContext(MenuGroupKeyContext)
  const [labelId, setLabelId] = React.useState<string | undefined>(undefined)
  const disabled = Boolean(props.disabled)
  const radio = React.useMemo(() => ({ key, disabled }), [key, disabled])
  let children = (
    <MenuGroupContext.Provider value={setLabelId}>
      <MenuGroupKeyContext.Provider value={key}>{props.children}</MenuGroupKeyContext.Provider>
    </MenuGroupContext.Provider>
  )
  if (slot === 'radioGroup') {
    children = (
      <MenuRadioGroupContext.Provider value={radio}>{children}</MenuRadioGroupContext.Provider>
    )
  }
  const own = { ...props, children, partKey: key, filterGroup, labelId }
  return usePart(instance, slot, own as UsePartProps, menuTags[slot])
}

const FILTER_ERROR = (part: string) =>
  `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
  'It reads the filter query and the matching items from the provider, which a plain menu ' +
  'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
  '<Menu.FilterProvider>. See https://base-ui.com/react/components/menu#filtering'

/** The menu a filter part renders in, which must be filterable. */
export function useMenuFilterInstance(part: string): AnyInstance {
  const instance = React.useContext(MenuInstanceContext)
  if (!instance?.options.filter) throw new Error(FILTER_ERROR(part))
  return instance
}
