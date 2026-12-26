import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  ContextMenuRoot as ContextMenuRootPrimitive,
  ContextMenuTrigger as ContextMenuTriggerPrimitive,
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuCheckboxItemIndicator as MenuCheckboxItemIndicatorPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuLinkItem as MenuLinkItemPrimitive,
  MenuPopup as MenuPopupPrimitive,
  MenuPortal as MenuPortalPrimitive,
  MenuPositioner as MenuPositionerPrimitive,
  MenuRadioGroup as MenuRadioGroupPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuRadioItemIndicator as MenuRadioItemIndicatorPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuSubmenuRoot as MenuSubmenuRootPrimitive,
  MenuSubmenuTrigger as MenuSubmenuTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/context-menu'
import {
  contextMenuCheckboxItemClassName,
  contextMenuContentClassName,
  contextMenuContentPositionerClassName,
  contextMenuItemClassName,
  contextMenuItemIndicatorClassName,
  contextMenuLabelClassName,
  contextMenuRadioItemClassName,
  contextMenuSeparatorClassName,
  contextMenuShortcutClassName,
  contextMenuSubContentClassName,
  contextMenuSubTriggerClassName,
  contextMenuSubTriggerIconClassName,
  contextMenuTriggerClassName,
} from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

type PositionerProps = {
  [
    K in
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
  ]?: ReturnType<MenuPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/** `inset` as React writes `data-inset={inset}`: no attribute while unset, `true` or `false`. */
const optionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** On an `ng-container`, as `ContextMenu.Root` has no element: `<ng-container uiContextMenu>`. */
@Directive({
  selector: '[uiContextMenu]',
  hostDirectives: [
    {
      directive: ContextMenuRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'disabled',
        'loopFocus',
        'highlightItemOnHover',
        'orientation',
        'closeParentOnEsc',
        'actionsRef',
      ],
      outputs: ['openChange', 'openChangeComplete', 'itemHighlighted'],
    },
  ],
})
class ContextMenu {}

/** On an `ng-template`: `<ng-template uiContextMenuPortal>`. */
@Directive({
  selector: 'ng-template[uiContextMenuPortal]',
  hostDirectives: [
    {
      directive: MenuPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class ContextMenuPortal {}

/** `<div uiContextMenuTrigger>`: the area that opens the menu on a right click or long press. */
@Directive({
  selector: '[uiContextMenuTrigger]',
  hostDirectives: [{ directive: ContextMenuTriggerPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'context-menu-trigger', '[class]': 'computedClass()' },
})
class ContextMenuTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(contextMenuTriggerClassName, this.userClass()),
  )
}

/**
 * `<div uiContextMenuContent>` inside `<ng-template uiContextMenuPortal>` (React's
 * `ContextMenuContent` renders the portal itself): the host is the Base UI positioner, with
 * React's `align`, `alignOffset`, `side` and `sideOffset` as its defaults
 * (`provideDefaultInputs`; a bound input wins), and the template renders the popup
 * (`data-slot="context-menu-content"`, where `class` goes) around the items.
 * `ContextMenuSubContent` extends it.
 */
@Component({
  selector: '[uiContextMenuContent]',
  imports: [MenuPopupPrimitive],
  hostDirectives: [
    {
      directive: MenuPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset'],
    },
  ],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => ContextMenuContent,
      align: 'start',
      alignOffset: 4,
      side: 'right',
      sideOffset: 0,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div hamurMenuPopup [attr.data-slot]="slot" [class]="computedClass()"><ng-content /></div>
  `,
})
class ContextMenuContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'context-menu-content'
  protected readonly positionerClassName = contextMenuContentPositionerClassName
  protected readonly computedClass = computed(() =>
    cn(contextMenuContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiContextMenuGroup]',
  hostDirectives: [{ directive: MenuGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'context-menu-group' },
})
class ContextMenuGroup {}

@Directive({
  selector: '[uiContextMenuLabel]',
  hostDirectives: [{ directive: MenuGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: {
    'data-slot': 'context-menu-label',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
})
class ContextMenuLabel {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(contextMenuLabelClassName, this.userClass()))
}

@Directive({
  selector: '[uiContextMenuItem]',
  hostDirectives: [
    {
      directive: MenuItemPrimitive,
      inputs: ['id', 'label', 'disabled', 'nativeButton', 'closeOnClick', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'context-menu-item',
    '[attr.data-inset]': 'inset()',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class ContextMenuItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly variant = input<'default' | 'destructive'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(contextMenuItemClassName, this.userClass()))
}

/** On an `ng-container`, as `Menu.SubmenuRoot` has no element: `<ng-container uiContextMenuSub>`. */
@Directive({
  selector: '[uiContextMenuSub]',
  hostDirectives: [
    {
      directive: MenuSubmenuRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'disabled',
        'loopFocus',
        'highlightItemOnHover',
        'orientation',
        'closeParentOnEsc',
        'actionsRef',
      ],
      outputs: ['openChange', 'openChangeComplete', 'itemHighlighted'],
    },
  ],
})
class ContextMenuSub {}

/** `<div uiContextMenuSubTrigger>`: its content, then lucide's chevron. */
@Component({
  selector: '[uiContextMenuSubTrigger]',
  hostDirectives: [
    {
      directive: MenuSubmenuTriggerPrimitive,
      inputs: [
        'id',
        'label',
        'disabled',
        'nativeButton',
        'openOnHover',
        'delay',
        'closeDelay',
        'className',
        'styleFn',
      ],
    },
  ],
  host: {
    'data-slot': 'context-menu-sub-trigger',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [class]="iconClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  `,
})
class ContextMenuSubTrigger {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = contextMenuSubTriggerIconClassName
  protected readonly computedClass = computed(() =>
    cn(contextMenuSubTriggerClassName, this.userClass()),
  )
}

/**
 * `<div uiContextMenuSubContent>` inside a portal of its sub-menu: `ContextMenuContent` with its
 * own `data-slot`, opening to the right. Its `class` replaces the sub-menu's `shadow-lg`, as
 * React's `className` replaces it.
 */
@Component({
  selector: '[uiContextMenuSubContent]',
  imports: [MenuPopupPrimitive],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => ContextMenuSubContent,
      align: 'start',
      alignOffset: 4,
      side: 'right',
      sideOffset: 0,
    }),
  ],
  template: `
    <div hamurMenuPopup [attr.data-slot]="slot" [class]="computedClass()"><ng-content /></div>
  `,
})
class ContextMenuSubContent extends ContextMenuContent {
  override readonly userClass = input<ClassValue>(contextMenuSubContentClassName, {
    alias: 'class',
  })

  protected override readonly slot: string = 'context-menu-sub-content'
}

@Component({
  selector: '[uiContextMenuCheckboxItem]',
  imports: [MenuCheckboxItemIndicatorPrimitive],
  hostDirectives: [
    {
      directive: MenuCheckboxItemPrimitive,
      inputs: [
        'id',
        'label',
        'disabled',
        'nativeButton',
        'closeOnClick',
        'checked',
        'defaultChecked',
        'className',
        'styleFn',
      ],
      outputs: ['checkedChange'],
    },
  ],
  host: {
    'data-slot': 'context-menu-checkbox-item',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
  template: `
    <span [class]="indicatorClassName"
      ><span hamurMenuCheckboxItemIndicator
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" /></svg></span
    ></span>
    <ng-content />
  `,
})
class ContextMenuCheckboxItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = contextMenuItemIndicatorClassName
  protected readonly computedClass = computed(() =>
    cn(contextMenuCheckboxItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiContextMenuRadioGroup]',
  hostDirectives: [
    {
      directive: MenuRadioGroupPrimitive,
      inputs: ['value', 'defaultValue', 'disabled', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'context-menu-radio-group' },
})
class ContextMenuRadioGroup {}

@Component({
  selector: '[uiContextMenuRadioItem]',
  imports: [MenuRadioItemIndicatorPrimitive],
  hostDirectives: [
    {
      directive: MenuRadioItemPrimitive,
      inputs: [
        'value',
        'id',
        'label',
        'disabled',
        'nativeButton',
        'closeOnClick',
        'className',
        'styleFn',
      ],
    },
  ],
  host: {
    'data-slot': 'context-menu-radio-item',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
  template: `
    <span [class]="indicatorClassName"
      ><span hamurMenuRadioItemIndicator
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" /></svg></span
    ></span>
    <ng-content />
  `,
})
class ContextMenuRadioItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = contextMenuItemIndicatorClassName
  protected readonly computedClass = computed(() =>
    cn(contextMenuRadioItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiContextMenuSeparator]',
  hostDirectives: [
    { directive: MenuSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'context-menu-separator', '[class]': 'computedClass()' },
})
class ContextMenuSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(contextMenuSeparatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiContextMenuShortcut]',
  host: { 'data-slot': 'context-menu-shortcut', '[class]': 'computedClass()' },
})
class ContextMenuShortcut {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(contextMenuShortcutClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiContextMenuLinkItem]',
  hostDirectives: [
    {
      directive: MenuLinkItemPrimitive,
      inputs: ['label', 'closeOnClick', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'context-menu-link-item', '[class]': 'computedClass()' },
})
class ContextMenuLinkItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(contextMenuItemClassName, this.userClass()))
}

export {
  ContextMenuLinkItem,
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
}
