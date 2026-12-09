import { ElementRef, booleanAttribute, inject, untracked } from '@angular/core'
import type { Provider } from '@angular/core'
import { rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import { COMPOSITE_ROOT } from '../internals/composite'
import type { CompositeRootContextValue } from '../internals/composite'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectDirection } from '../internals/direction'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { TOOLBAR_GROUP, TOOLBAR_ROOT } from '../internals/toolbarContext'
import type { ToolbarGroupContextValue, ToolbarRootContextValue } from '../internals/toolbarContext'

export const toBoolean = (value: unknown) => booleanAttribute(value)

const rovingOf = (root: ReturnType<typeof injectRoot>) =>
  (instanceOf(root).api as ToolbarApi).roving

/** What the parts inside a Toolbar read: its disabled state and orientation, from its options. */
export const provideToolbarContext: Provider = {
  provide: TOOLBAR_ROOT,
  useFactory: (): ToolbarRootContextValue => {
    const root = inject(tokenOf(toolbarPrimitive))
    return {
      disabled: () => Boolean(root.options?.()['disabled']),
      orientation: () => (root.options?.()['orientation'] ?? 'horizontal') as never,
    }
  },
}

/** The Toolbar as the composite root of the components that read one (a toggle, a menu trigger). */
export const provideToolbarComposite: Provider = {
  provide: COMPOSITE_ROOT,
  useFactory: (): CompositeRootContextValue => {
    const root = inject(tokenOf(toolbarPrimitive))
    const value = () => {
      const roving = rovingOf(root)
      return rovingCompositeRoot(roving, roving.highlightedIndex)
    }
    return {
      get highlightedIndex() {
        return value().highlightedIndex
      },
      onHighlightedIndexChange: (index, scroll) => value().onHighlightedIndexChange(index, scroll),
      onItemFocus: (index, event) => value().onItemFocus(index, event),
      highlightItemOnHover: false,
      relayKeyboardEvent: (event) => value().relayKeyboardEvent(event),
    }
  },
}

interface GroupHolder extends ToolbarGroupContextValue {
  read: () => boolean
}

export const provideToolbarGroup: Provider = {
  provide: TOOLBAR_GROUP,
  useFactory: (): GroupHolder => {
    const holder: GroupHolder = { read: () => false, disabled: () => holder.read() }
    return holder
  },
}

export const injectToolbarRootValue = () => inject(TOOLBAR_ROOT)
export const injectToolbarGroupValue = () => inject(TOOLBAR_GROUP)

export function injectToolbarRoot(_owner?: object): PartHooks {
  const root = injectRoot(toolbarPrimitive)
  const direction = injectDirection()
  return {
    root,
    late: true,
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => (instanceOf(root).api as ToolbarApi).setRtl(rtl))
      return {}
    },
  }
}

export function injectToolbarGroup(owner: { disabled(): boolean }): PartHooks {
  const group = inject(TOOLBAR_GROUP) as GroupHolder
  group.read = () => owner.disabled()
  return {}
}

/** A button, input or link: its key and the disabled state of the group around it are the renderer's. */
export function injectToolbarItem(_owner?: object): PartHooks {
  const root = injectRoot(toolbarPrimitive)
  const group = inject(TOOLBAR_GROUP, { optional: true })
  const key = Symbol('toolbar-item')
  return {
    root,
    props: () => ({ key, groupDisabled: Boolean(group?.disabled()) }),
  }
}

export function injectToolbarButton(owner: {
  disabled(): boolean
  focusableWhenDisabled(): boolean
}): PartHooks {
  const group = inject(TOOLBAR_GROUP, { optional: true })
  const toolbar = inject(TOOLBAR_ROOT)
  // Keys must reach the toolbar while the button is focusable when disabled (roving focus).
  useDisabledGuard(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    () => untracked(() => toolbar.disabled() || Boolean(group?.disabled()) || owner.disabled()),
    () => untracked(owner.focusableWhenDisabled),
    { passKeys: true },
  )
  return injectToolbarItem()
}
