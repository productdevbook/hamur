import {
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core'
import { applyProps, createAppliedProps } from '../internals/applyProps'
import { Virtualizer } from './parts'
import { registerTemplateContainer, unregisterTemplateContainer } from './virtualizerParts'
import type {
  VirtualizerGroupHeaderContext,
  VirtualizerHeaderProps,
  VirtualizerItemContext,
  VirtualizerItemProps,
} from './types'

/**
 * The row template: `<ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">`
 * inside `hamurVirtualizer`. Spread `props` onto a bare `<tr>` with `[hamurVirtualizerRow]`.
 */
@Directive({ selector: 'ng-template[hamurVirtualizerItem]' })
export class VirtualizerItem<Item = any> {
  constructor() {
    const virtualizer = inject<Virtualizer<Item>>(Virtualizer)
    const template = inject<TemplateRef<VirtualizerItemContext<Item>>>(TemplateRef)
    virtualizer.itemTemplate.set(template)
    registerTemplateContainer(template, inject(ViewContainerRef))
    inject(DestroyRef).onDestroy(() => {
      unregisterTemplateContainer(template)
      if (untracked(virtualizer.itemTemplate) === template) {
        virtualizer.itemTemplate.set(null)
      }
    })
  }

  static ngTemplateContextGuard<Item>(
    _directive: VirtualizerItem<Item>,
    _context: unknown,
  ): _context is VirtualizerItemContext<Item> {
    return true
  }
}

/**
 * The group header template:
 * `<ng-template hamurVirtualizerGroupHeader let-group let-groupIndex="groupIndex" let-props="props">`.
 * Spread `props` onto the header with `[hamurVirtualizerRow]`: its `id` names the group.
 */
@Directive({ selector: 'ng-template[hamurVirtualizerGroupHeader]' })
export class VirtualizerGroupHeader<Item = any> {
  constructor() {
    const virtualizer = inject<Virtualizer<Item>>(Virtualizer)
    const template = inject<TemplateRef<VirtualizerGroupHeaderContext<Item>>>(TemplateRef)
    virtualizer.headerTemplate.set(template)
    inject(DestroyRef).onDestroy(() => {
      if (untracked(virtualizer.headerTemplate) === template) {
        virtualizer.headerTemplate.set(null)
      }
    })
  }

  static ngTemplateContextGuard<Item>(
    _directive: VirtualizerGroupHeader<Item>,
    _context: unknown,
  ): _context is VirtualizerGroupHeaderContext<Item> {
    return true
  }
}

/**
 * Writes the props a row template or a group header template receives onto its element: the
 * measuring ref, `style`, `data-index`, the ARIA and a header's `id`. Needed on a bare `<tr>` in
 * the table layout, where the row itself is measured.
 */
@Directive({ selector: '[hamurVirtualizerRow]' })
export class VirtualizerRow {
  readonly props = input<VirtualizerItemProps | VirtualizerHeaderProps | null | undefined>(
    undefined,
    { alias: 'hamurVirtualizerRow' },
  )

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const applied = createAppliedProps()
    let ref: ((element: Element | null) => void) | undefined
    effect(() => {
      const props = this.props()
      untracked(() => {
        const { ref: nextRef, ...rest } = (props ?? {}) as Record<string, any>
        applyProps(element, rest, applied)
        if (nextRef !== ref) {
          ref?.(null)
          ref = nextRef
          ref?.(element)
        }
      })
    })
    inject(DestroyRef).onDestroy(() => ref?.(null))
  }
}
