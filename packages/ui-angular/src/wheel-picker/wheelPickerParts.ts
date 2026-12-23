import { DestroyRef, ElementRef, effect, inject, untracked } from '@angular/core'
import { wheelPickerColumnPrimitive, wheelPickerPrimitive } from '@hamur/ui-dom/wheel-picker'
import { wheelPickerPrehydrationScript } from '@hamur/ui-dom/wheel-picker-prehydration'
import { bindPart } from '@hamur/ui-dom/primitive/index'
import { newKey } from '../internals/ids'
import { usePrehydrationScript } from '../internals/prehydration'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'

const HIDDEN_ATTRIBUTES = ['type', 'name', 'form', 'disabled', 'value']

/** A ColumnLabel is a part of its own key. */
export function injectWheelPickerColumnLabel(_owner?: object): PartHooks {
  const key = newKey()
  return { props: () => ({ key }) }
}

export function injectWheelPickerItem(_owner?: object): PartHooks {
  const root = inject(tokenOf(wheelPickerColumnPrimitive), { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: WheelPickerColumnContext is missing. hamurWheelPickerItem must be placed within hamurWheelPickerColumn.',
    )
  }
  const key = newKey()
  return { root, props: () => ({ key }) }
}

/** The hidden input of a Column with a `name`, after the Column and its prehydration script. */
function injectColumnInput(root: Root, host: HTMLElement) {
  const seen = derived(root, (instance, tracker) =>
    instance.part('hiddenInput' as never, {}).evaluate({}, tracker),
  )
  const { server } = injectSsrState()
  let input: HTMLInputElement | null = null
  let unbind: (() => void) | undefined
  const remove = () => {
    unbind?.()
    unbind = undefined
    input?.remove()
    input = null
  }
  effect(() => {
    const { present, attrs } = seen().value
    untracked(() => {
      const parent = host.parentNode
      if (!present || !parent) {
        remove()
        return
      }
      const created = !input
      input ??= markAdded(host.ownerDocument.createElement('input'))
      for (const name of HIDDEN_ATTRIBUTES) {
        const value = (attrs as Record<string, string | undefined>)[name]
        if (value === undefined) input.removeAttribute(name)
        else input.setAttribute(name, value)
      }
      if (!created) return
      const next = host.nextSibling as Element | null
      const after = next?.nodeName === 'SCRIPT' ? next : host
      parent.insertBefore(input, after.nextSibling)
      if (!server) {
        unbind = bindPart(instanceOf(root), 'hiddenInput', input, {})
      }
    })
  })
  inject(DestroyRef).onDestroy(remove)
}

interface ColumnOwner {
  renderBeforeHydration(): unknown
  isItemDisabled(): unknown
  isItemEqualToValue(): unknown
  itemToStringLabel(): unknown
  itemToStringValue(): unknown
}

/** The Column is given its Root's instance and the functions that are inputs; its script and hidden input are its next siblings. */
export function injectWheelPickerColumn(owner: ColumnOwner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const picker = injectRoot(wheelPickerPrimitive)
  const root = injectRoot(wheelPickerColumnPrimitive)
  const ssr = injectSsrState()
  const enabled = () => Boolean(owner.renderBeforeHydration())
  usePrehydrationScript(host, wheelPickerPrehydrationScript, enabled)
  if (!ssr.server) {
    // The render that hydrates keeps the server's script.
    const restore = effect(() => {
      restore.destroy()
      if (!untracked(enabled)) return
      const script = host.parentNode ? ssr.takeServerScript(host.parentNode) : null
      if (script && host.parentNode) host.parentNode.insertBefore(script, host.nextSibling)
    })
  }
  injectColumnInput(root, host)
  return {
    options: () => ({
      root: instanceOf(picker),
      isItemDisabled: owner.isItemDisabled(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
    }),
  }
}
