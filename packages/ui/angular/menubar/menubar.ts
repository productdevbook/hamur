import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuCheckboxItemIndicator as MenuCheckboxItemIndicatorPrimitive,
  MenuLinkItem as MenuLinkItemPrimitive,
  MenuPopup as MenuPopupPrimitive,
  MenuPositioner as MenuPositionerPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuRadioItemIndicator as MenuRadioItemIndicatorPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/menu'
import { Menubar as MenubarPrimitive } from '@hamur/ui-angular/menubar'
import {
  menubarCheckboxItemClassName,
  menubarClassName,
  menubarContentClassName,
  menubarItemClassName,
  menubarItemIndicatorClassName,
  menubarLabelClassName,
  menubarRadioItemClassName,
  menubarSeparatorClassName,
  menubarShortcutClassName,
  menubarSubContentClassName,
  menubarSubTriggerClassName,
  menubarTriggerClassName,
} from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../dropdown-menu/dropdown-menu.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `inset` as React writes `data-inset={inset}`: no attribute while unset, `true` or `false`. */
const optionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** `<div uiMenubar>`: the Base UI menubar, around `uiMenubarMenu`s. */
@Directive({
  selector: '[uiMenubar]',
  hostDirectives: [
    {
      directive: MenubarPrimitive,
      inputs: ['modal', 'disabled', 'orientation', 'loopFocus', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'menubar', '[class]': 'computedClass()' },
})
class Menubar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(menubarClassName, this.userClass()))
}

/** On an `ng-container`: `<ng-container uiMenubarMenu>`, the `DropdownMenu` item. */
@Directive({ selector: '[uiMenubarMenu]' })
class MenubarMenu extends DropdownMenu {}

@Directive({ selector: '[uiMenubarGroup]' })
class MenubarGroup extends DropdownMenuGroup {
  protected override readonly slot: string = 'menubar-group'
}

/** On an `ng-template`: `<ng-template uiMenubarPortal>`. */
@Directive({ selector: 'ng-template[uiMenubarPortal]' })
class MenubarPortal extends DropdownMenuPortal {}

@Directive({ selector: '[uiMenubarTrigger]', host: { '[class]': 'computedClass()' } })
class MenubarTrigger extends DropdownMenuTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected override readonly slot: string = 'menubar-trigger'
  protected readonly computedClass = computed(() => cn(menubarTriggerClassName, this.userClass()))
}

/**
 * `<div uiMenubarContent>` inside `<ng-template uiMenubarPortal>`: `DropdownMenuContent` with its
 * own `data-slot` and classes and React's menubar placement as its defaults.
 */
@Component({
  selector: '[uiMenubarContent]',
  imports: [MenuPopupPrimitive],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => MenubarContent,
      align: 'start',
      alignOffset: -4,
      side: 'bottom',
      sideOffset: 8,
    }),
  ],
  template: `
    <div hamurMenuPopup [attr.data-slot]="slot" [class]="computedClass()"><ng-content /></div>
  `,
})
class MenubarContent extends DropdownMenuContent {
  protected override readonly slot: string = 'menubar-content'
  protected override get partClass(): ClassValue {
    return menubarContentClassName
  }
}

@Directive({ selector: '[uiMenubarItem]' })
class MenubarItem extends DropdownMenuItem {
  protected override readonly slot: string = 'menubar-item'
  protected override readonly partClass: ClassValue = menubarItemClassName
}

@Component({
  selector: '[uiMenubarCheckboxItem]',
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
    'data-slot': 'menubar-checkbox-item',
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
class MenubarCheckboxItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = menubarItemIndicatorClassName
  protected readonly computedClass = computed(() =>
    cn(menubarCheckboxItemClassName, this.userClass()),
  )
}

@Directive({ selector: '[uiMenubarRadioGroup]' })
class MenubarRadioGroup extends DropdownMenuRadioGroup {
  protected override readonly slot: string = 'menubar-radio-group'
}

@Component({
  selector: '[uiMenubarRadioItem]',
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
    'data-slot': 'menubar-radio-item',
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
class MenubarRadioItem {
  readonly inset = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = menubarItemIndicatorClassName
  protected readonly computedClass = computed(() => cn(menubarRadioItemClassName, this.userClass()))
}

@Directive({ selector: '[uiMenubarLabel]' })
class MenubarLabel extends DropdownMenuLabel {
  protected override readonly slot: string = 'menubar-label'
  protected override readonly partClass: ClassValue = menubarLabelClassName
}

@Directive({ selector: '[uiMenubarSeparator]' })
class MenubarSeparator extends DropdownMenuSeparator {
  protected override readonly slot: string = 'menubar-separator'
  protected override readonly partClass: ClassValue = menubarSeparatorClassName
}

@Directive({ selector: '[uiMenubarShortcut]' })
class MenubarShortcut extends DropdownMenuShortcut {
  protected override readonly slot: string = 'menubar-shortcut'
  protected override readonly partClass: ClassValue = menubarShortcutClassName
}

/** On an `ng-container`: `<ng-container uiMenubarSub>`, the `DropdownMenuSub` item. */
@Directive({ selector: '[uiMenubarSub]' })
class MenubarSub extends DropdownMenuSub {}

/** `DropdownMenuSubTrigger` with its own `data-slot` and classes: its content, then the chevron. */
@Component({
  selector: '[uiMenubarSubTrigger]',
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
class MenubarSubTrigger extends DropdownMenuSubTrigger {
  protected override readonly slot: string = 'menubar-sub-trigger'
  protected override readonly partClass: ClassValue = menubarSubTriggerClassName
}

/** `DropdownMenuSubContent` with its own `data-slot` and classes, after the sub-menu's. */
@Component({
  selector: '[uiMenubarSubContent]',
  imports: [MenuPopupPrimitive],
  providers: [
    provideDefaultInputs(MenuPositionerPrimitive, {
      positionerProps: () => MenubarSubContent,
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
class MenubarSubContent extends DropdownMenuSubContent {
  protected override readonly slot: string = 'menubar-sub-content'
  /** The sub-menu's classes, then the menubar's. */
  protected override get partClass(): ClassValue {
    return [super.partClass, menubarSubContentClassName]
  }
}

@Directive({
  selector: '[uiMenubarLinkItem]',
  hostDirectives: [
    {
      directive: MenuLinkItemPrimitive,
      inputs: ['label', 'closeOnClick', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'menubar-link-item', '[class]': 'computedClass()' },
})
class MenubarLinkItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(menubarItemClassName, this.userClass()))
}

export {
  MenubarLinkItem,
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
}
