import { Component, Directive, computed, input } from '@angular/core'
import {
  NavigationMenuContent as NavigationMenuContentPrimitive,
  NavigationMenuIcon as NavigationMenuIconPrimitive,
  NavigationMenuItem as NavigationMenuItemPrimitive,
  NavigationMenuLink as NavigationMenuLinkPrimitive,
  NavigationMenuList as NavigationMenuListPrimitive,
  NavigationMenuPopup as NavigationMenuPopupPrimitive,
  NavigationMenuPortal as NavigationMenuPortalPrimitive,
  NavigationMenuPositioner as NavigationMenuPositionerPrimitive,
  NavigationMenuRoot as NavigationMenuRootPrimitive,
  NavigationMenuTrigger as NavigationMenuTriggerPrimitive,
  NavigationMenuViewport as NavigationMenuViewportPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/navigation-menu'
import {
  navigationMenuClassName,
  navigationMenuContentClassName,
  navigationMenuIndicatorArrowClassName,
  navigationMenuIndicatorClassName,
  navigationMenuItemClassName,
  navigationMenuLinkClassName,
  navigationMenuListClassName,
  navigationMenuPopupClassName,
  navigationMenuPositionerClassName,
  navigationMenuTriggerClassName,
  navigationMenuTriggerIconClassName,
  navigationMenuTriggerStyle,
  navigationMenuViewportClassName,
} from '../../styles/navigation-menu.ts'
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
  ]?: ReturnType<NavigationMenuPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]
type Align = 'start' | 'center' | 'end'

/**
 * `<div uiNavigationMenuPositioner>` inside `<ng-template hamurNavigationMenuPortal>`, which
 * `NavigationMenu` renders for you (React's `NavigationMenuPositioner` renders the portal itself):
 * the host is the Base UI positioner, with React's `side`, `sideOffset`, `align` and `alignOffset`
 * as its defaults (`provideDefaultInputs`; a bound input wins), and the template renders the popup
 * and the viewport the content moves into.
 */
@Component({
  selector: '[uiNavigationMenuPositioner]',
  imports: [NavigationMenuPopupPrimitive, NavigationMenuViewportPrimitive],
  hostDirectives: [
    {
      directive: NavigationMenuPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset', 'className', 'styleFn'],
    },
  ],
  providers: [
    provideDefaultInputs(NavigationMenuPositionerPrimitive, {
      positionerProps: () => NavigationMenuPositioner,
      side: 'bottom',
      sideOffset: 8,
      align: 'start',
      alignOffset: 0,
    }),
  ],
  host: { '[class]': 'computedClass()' },
  template: `
    <div hamurNavigationMenuPopup [class]="popupClassName">
      <div hamurNavigationMenuViewport [class]="viewportClassName"></div>
    </div>
  `,
})
class NavigationMenuPositioner {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly popupClassName = navigationMenuPopupClassName
  protected readonly viewportClassName = navigationMenuViewportClassName
  protected readonly computedClass = computed(() =>
    cn(navigationMenuPositionerClassName, this.userClass()),
  )
}

/**
 * `<nav uiNavigationMenu>`: the Base UI root with its content, then the portal and the
 * `NavigationMenuPositioner` (with `align`, `start` by default) that React's item renders.
 */
@Component({
  selector: '[uiNavigationMenu]',
  imports: [NavigationMenuPortalPrimitive, NavigationMenuPositioner],
  hostDirectives: [
    {
      directive: NavigationMenuRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'delay',
        'closeDelay',
        'orientation',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'openChangeComplete'],
    },
  ],
  host: { 'data-slot': 'navigation-menu', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <ng-template hamurNavigationMenuPortal>
      <div uiNavigationMenuPositioner [positionerProps]="positionerProps()" [align]="align()"></div>
    </ng-template>
  `,
})
class NavigationMenu {
  readonly positionerProps = input<PositionerProps>()
  readonly align = input<Align>('start')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(navigationMenuClassName, this.userClass()))
}

@Directive({
  selector: '[uiNavigationMenuList]',
  hostDirectives: [{ directive: NavigationMenuListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'navigation-menu-list', '[class]': 'computedClass()' },
})
class NavigationMenuList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(navigationMenuListClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiNavigationMenuItem]',
  hostDirectives: [
    { directive: NavigationMenuItemPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'navigation-menu-item', '[class]': 'computedClass()' },
})
class NavigationMenuItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(navigationMenuItemClassName, this.userClass()),
  )
}

/** `<button uiNavigationMenuTrigger>`: its content, a space, then lucide's chevron. */
@Component({
  selector: '[uiNavigationMenuTrigger]',
  hostDirectives: [
    {
      directive: NavigationMenuTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'navigation-menu-trigger', '[class]': 'computedClass()' },
  template: `<ng-content />&ngsp;<svg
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
      <path d="m6 9 6 6 6-6" />
    </svg>`,
})
class NavigationMenuTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = navigationMenuTriggerIconClassName
  protected readonly computedClass = computed(() =>
    cn(navigationMenuTriggerStyle(), navigationMenuTriggerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiNavigationMenuContent]',
  hostDirectives: [
    { directive: NavigationMenuContentPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'navigation-menu-content', '[class]': 'computedClass()' },
})
class NavigationMenuContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(navigationMenuContentClassName, this.userClass()),
  )
}

/** `<a uiNavigationMenuLink href="…" active>`. */
@Directive({
  selector: '[uiNavigationMenuLink]',
  hostDirectives: [
    {
      directive: NavigationMenuLinkPrimitive,
      inputs: ['active', 'closeOnClick', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'navigation-menu-link', '[class]': 'computedClass()' },
})
class NavigationMenuLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(navigationMenuLinkClassName, this.userClass()),
  )
}

/** `<span uiNavigationMenuIndicator>` in a trigger: the Base UI icon with its arrow. */
@Component({
  selector: '[uiNavigationMenuIndicator]',
  hostDirectives: [{ directive: NavigationMenuIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'navigation-menu-indicator', '[class]': 'computedClass()' },
  template: `<div [class]="arrowClassName"></div>`,
})
class NavigationMenuIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly arrowClassName = navigationMenuIndicatorArrowClassName
  protected readonly computedClass = computed(() =>
    cn(navigationMenuIndicatorClassName, this.userClass()),
  )
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuPositioner,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
}
