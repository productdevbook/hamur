import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuCheckboxItemIndicator as MenuCheckboxItemIndicatorPrimitive,
  MenuClear as MenuClearPrimitive,
  MenuEmpty as MenuEmptyPrimitive,
  MenuFilterProvider as MenuFilterProviderPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuInput as MenuInputPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuLinkItem as MenuLinkItemPrimitive,
  MenuList as MenuListPrimitive,
  MenuPopup as MenuPopupPrimitive,
  MenuPortal as MenuPortalPrimitive,
  MenuPositioner as MenuPositionerPrimitive,
  MenuRadioGroup as MenuRadioGroupPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuRadioItemIndicator as MenuRadioItemIndicatorPrimitive,
  MenuRoot as MenuRootPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuSubmenuRoot as MenuSubmenuRootPrimitive,
  MenuSubmenuTrigger as MenuSubmenuTriggerPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/menu'
import {
  dropdownMenuCheckboxItemClassName,
  dropdownMenuContentClassName,
  dropdownMenuContentPositionerClassName,
  dropdownMenuItemClassName,
  dropdownMenuItemIndicatorClassName,
  dropdownMenuLabelClassName,
  dropdownMenuRadioItemClassName,
  dropdownMenuSeparatorClassName,
  dropdownMenuShortcutClassName,
  dropdownMenuSubContentClassName,
  dropdownMenuSubTriggerClassName,
  dropdownMenuSubTriggerIconClassName,
  dropdownMenuInputClassName,
  dropdownMenuListClassName,
  dropdownMenuClearClassName,
  dropdownMenuEmptyClassName,
} from '../../styles/dropdown-menu.ts'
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

/**
 * On an `ng-container`, as `Menu.Root` has no element: `<ng-container uiDropdownMenu>`.
 * `MenubarMenu` extends it.
 */
@Directive({
  selector: '[uiDropdownMenu]',
  hostDirectives: [
    {
      directive: MenuRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'disabled',
        'loopFocus',
        'highlightItemOnHover',
        'orientation',
        'closeParentOnEsc',
        'actionsRef',
        'modal',
        'handle',
        'triggerId',
        'defaultTriggerId',
      ],
      outputs: ['openChange', 'openChangeComplete', 'itemHighlighted'],
    },
  ],
})
class DropdownMenu {}

/** On an `ng-template`: `<ng-template uiDropdownMenuPortal>`. `MenubarPortal` extends it. */
@Directive({
  selector: 'ng-template[uiDropdownMenuPortal]',
  hostDirectives: [
    {
      directive: MenuPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class DropdownMenuPortal {}

/** `<button uiDropdownMenuTrigger>`. `MenubarTrigger` extends it with its classes. */
@Directive({
  selector: '[uiDropdownMenuTrigger]',
  hostDirectives: [
    {
      directive: MenuTriggerPrimitive,
      inputs: [
        'disabled',
        'nativeButton',
        'id',
        'openOnHover',
        'delay',
        'closeDelay',
        'handle',
        'payload',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { '[attr.data-slot]': 'slot' },
})
class DropdownMenuTrigger {
  protected readonly slot: string = 'dropdown-menu-trigger'
}

/**
 * `<div uiDropdownMenuContent>` inside `<ng-template uiDropdownMenuPortal>` (React's
 * `DropdownMenuContent` renders the portal itself): the host is the Base UI positioner, with
 * React's `align`, `alignOffset`, `side` and `sideOffset` as its defaults
 * (`provideDefaultInputs`; a bound input wins), and the template renders the popup
 * (`data-slot="dropdown-menu-content"`, where `class` goes) around the items.
 * `DropdownMenuSubContent` and `MenubarContent` extend it.
 */
@Component({
  selector: '[uiDropdownMenuContent]',
  imports: [MenuPopupPrimitive],
  hostDirectives: [
    {
      directive: MenuPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset'],
    },
  ],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => DropdownMenuContent,
      align: 'start',
      alignOffset: 0,
      side: 'bottom',
      sideOffset: 4,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div hamurMenuPopup [attr.data-slot]="slot" [class]="computedClass()"><ng-content /></div>
  `,
})
class DropdownMenuContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-content'
  /**
   * The classes of a part that extends this one, between the content's and `class`; a getter, so
   * a part that extends that one can add its own after them (`super.partClass`).
   */
  protected get partClass(): ClassValue {
    return undefined
  }
  protected readonly positionerClassName = dropdownMenuContentPositionerClassName
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuContentClassName, cn(this.partClass, this.userClass())),
  )
}

/** `<div uiDropdownMenuGroup>`. `MenubarGroup` extends it. */
@Directive({
  selector: '[uiDropdownMenuGroup]',
  hostDirectives: [{ directive: MenuGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { '[attr.data-slot]': 'slot' },
})
class DropdownMenuGroup {
  protected readonly slot: string = 'dropdown-menu-group'
}

/** `<div uiDropdownMenuLabel inset>`. `MenubarLabel` extends it. */
@Directive({
  selector: '[uiDropdownMenuLabel]',
  hostDirectives: [{ directive: MenuGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: {
    '[attr.data-slot]': 'slot',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
})
class DropdownMenuLabel {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-label'
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuLabelClassName, cn(this.partClass, this.userClass())),
  )
}

/** `<div uiDropdownMenuItem variant="destructive">`. `MenubarItem` extends it. */
@Directive({
  selector: '[uiDropdownMenuItem]',
  hostDirectives: [
    {
      directive: MenuItemPrimitive,
      inputs: ['id', 'label', 'disabled', 'nativeButton', 'closeOnClick', 'className', 'styleFn'],
    },
  ],
  host: {
    '[attr.data-slot]': 'slot',
    '[attr.data-inset]': 'inset()',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class DropdownMenuItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly variant = input<'default' | 'destructive'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-item'
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuItemClassName, cn(this.partClass, this.userClass())),
  )
}

/** On an `ng-container`, as `Menu.SubmenuRoot` has no element. `MenubarSub` extends it. */
@Directive({
  selector: '[uiDropdownMenuSub]',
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
class DropdownMenuSub {}

/**
 * `<div uiDropdownMenuSubTrigger>`: its content, then lucide's chevron. `MenubarSubTrigger`
 * extends it.
 */
@Component({
  selector: '[uiDropdownMenuSubTrigger]',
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
    '[attr.data-slot]': 'slot',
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
class DropdownMenuSubTrigger {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-sub-trigger'
  protected readonly partClass: ClassValue = undefined
  protected readonly iconClassName = dropdownMenuSubTriggerIconClassName
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuSubTriggerClassName, cn(this.partClass, this.userClass())),
  )
}

/**
 * `<div uiDropdownMenuSubContent>` inside a portal of its sub-menu: `DropdownMenuContent` with
 * its own `data-slot` and classes and React's sub-menu placement as its defaults.
 * `MenubarSubContent` extends it.
 */
@Component({
  selector: '[uiDropdownMenuSubContent]',
  imports: [MenuPopupPrimitive],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => DropdownMenuSubContent,
      align: 'start',
      alignOffset: -3,
      side: 'right',
      sideOffset: 0,
    }),
  ],
  template: `
    <div hamurMenuPopup [attr.data-slot]="slot" [class]="computedClass()"><ng-content /></div>
  `,
})
class DropdownMenuSubContent extends DropdownMenuContent {
  protected override readonly slot: string = 'dropdown-menu-sub-content'
  protected override get partClass(): ClassValue {
    return dropdownMenuSubContentClassName
  }
}

/** `<div uiDropdownMenuCheckboxItem>`: lucide's check in the Base UI indicator, then the content. */
@Component({
  selector: '[uiDropdownMenuCheckboxItem]',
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
    'data-slot': 'dropdown-menu-checkbox-item',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
  template: `
    <span [class]="indicatorClassName" data-slot="dropdown-menu-checkbox-item-indicator"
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
class DropdownMenuCheckboxItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = dropdownMenuItemIndicatorClassName
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuCheckboxItemClassName, this.userClass()),
  )
}

/** `<div uiDropdownMenuRadioGroup defaultValue="top">`. `MenubarRadioGroup` extends it. */
@Directive({
  selector: '[uiDropdownMenuRadioGroup]',
  hostDirectives: [
    {
      directive: MenuRadioGroupPrimitive,
      inputs: ['value', 'defaultValue', 'disabled', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { '[attr.data-slot]': 'slot' },
})
class DropdownMenuRadioGroup {
  protected readonly slot: string = 'dropdown-menu-radio-group'
}

/** `<div uiDropdownMenuRadioItem value="top">`: lucide's check in the Base UI indicator. */
@Component({
  selector: '[uiDropdownMenuRadioItem]',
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
    'data-slot': 'dropdown-menu-radio-item',
    '[attr.data-inset]': 'inset()',
    '[class]': 'computedClass()',
  },
  template: `
    <span [class]="indicatorClassName" data-slot="dropdown-menu-radio-item-indicator"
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
class DropdownMenuRadioItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = dropdownMenuItemIndicatorClassName
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuRadioItemClassName, this.userClass()),
  )
}

/** `<div uiDropdownMenuSeparator>`. `MenubarSeparator` extends it. */
@Directive({
  selector: '[uiDropdownMenuSeparator]',
  hostDirectives: [
    { directive: MenuSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class DropdownMenuSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-separator'
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuSeparatorClassName, cn(this.partClass, this.userClass())),
  )
}

/** `<span uiDropdownMenuShortcut>⌘P</span>`. `MenubarShortcut` extends it. */
@Directive({
  selector: '[uiDropdownMenuShortcut]',
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class DropdownMenuShortcut {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'dropdown-menu-shortcut'
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuShortcutClassName, cn(this.partClass, this.userClass())),
  )
}

@Directive({
  selector: '[uiDropdownMenuLinkItem]',
  hostDirectives: [
    {
      directive: MenuLinkItemPrimitive,
      inputs: ['label', 'closeOnClick', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dropdown-menu-link-item', '[class]': 'computedClass()' },
})
class DropdownMenuLinkItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(dropdownMenuItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiDropdownMenuFilterProvider]',
  hostDirectives: [
    {
      directive: MenuFilterProviderPrimitive,
      inputs: ['filter', 'value', 'defaultValue', 'autoHighlight', 'locale'],
      outputs: ['valueChange'],
    },
  ],
})
class DropdownMenuFilterProvider {}

@Directive({
  selector: '[uiDropdownMenuInput]',
  hostDirectives: [{ directive: MenuInputPrimitive, inputs: ['disabled', 'className', 'styleFn'] }],
  host: { 'data-slot': 'dropdown-menu-input', '[class]': 'computedClass()' },
})
class DropdownMenuInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuInputClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDropdownMenuList]',
  hostDirectives: [{ directive: MenuListPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'dropdown-menu-list', '[class]': 'computedClass()' },
})
class DropdownMenuList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(dropdownMenuListClassName, this.userClass()))
}

@Directive({
  selector: '[uiDropdownMenuClear]',
  hostDirectives: [
    { directive: MenuClearPrimitive, inputs: ['disabled', 'nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'dropdown-menu-clear', '[class]': 'computedClass()' },
})
class DropdownMenuClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuClearClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDropdownMenuEmpty]',
  hostDirectives: [{ directive: MenuEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'dropdown-menu-empty', '[class]': 'computedClass()' },
})
class DropdownMenuEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(dropdownMenuEmptyClassName, this.userClass()),
  )
}

export {
  DropdownMenuEmpty,
  DropdownMenuClear,
  DropdownMenuList,
  DropdownMenuInput,
  DropdownMenuFilterProvider,
  DropdownMenuLinkItem,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}
