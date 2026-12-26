import { Directive, computed, input } from '@angular/core'
import {
  DrillDownMenuRoot as DrillDownMenuRootPrimitive,
  DrillDownMenuViewport as DrillDownMenuViewportPrimitive,
  DrillDownMenuLevel as DrillDownMenuLevelPrimitive,
  DrillDownMenuBack as DrillDownMenuBackPrimitive,
  DrillDownMenuTitle as DrillDownMenuTitlePrimitive,
  DrillDownMenuList as DrillDownMenuListPrimitive,
  DrillDownMenuItem as DrillDownMenuItemPrimitive,
  DrillDownMenuLink as DrillDownMenuLinkPrimitive,
  DrillDownMenuTrigger as DrillDownMenuTriggerPrimitive,
} from '@hamur/ui-angular/drill-down-menu'
import {
  drillDownMenuClassName,
  drillDownMenuViewportClassName,
  drillDownMenuLevelClassName,
  drillDownMenuBackClassName,
  drillDownMenuTitleClassName,
  drillDownMenuListClassName,
  drillDownMenuItemClassName,
  drillDownMenuLinkClassName,
  drillDownMenuTriggerClassName,
} from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiDrillDownMenu]',
  hostDirectives: [
    {
      directive: DrillDownMenuRootPrimitive,
      inputs: ['path', 'defaultPath', 'navigationKeys', 'labels', 'className', 'styleFn'],
      outputs: ['pathChange', 'pathChangeComplete'],
    },
  ],
  host: { 'data-slot': 'drill-down-menu', '[class]': 'computedClass()' },
})
class DrillDownMenu {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(drillDownMenuClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrillDownMenuViewport]',
  hostDirectives: [{ directive: DrillDownMenuViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'drill-down-menu-viewport', '[class]': 'computedClass()' },
})
class DrillDownMenuViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuLevel]',
  hostDirectives: [
    { directive: DrillDownMenuLevelPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'drill-down-menu-level', '[class]': 'computedClass()' },
})
class DrillDownMenuLevel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuLevelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuBack]',
  hostDirectives: [
    { directive: DrillDownMenuBackPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'drill-down-menu-level-back', '[class]': 'computedClass()' },
})
class DrillDownMenuBack {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      drillDownMenuBackClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiDrillDownMenuTitle]',
  hostDirectives: [
    { directive: DrillDownMenuTitlePrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'drill-down-menu-level-title', '[class]': 'computedClass()' },
})
class DrillDownMenuTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuTitleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuList]',
  hostDirectives: [{ directive: DrillDownMenuListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'drill-down-menu-level-list', '[class]': 'computedClass()' },
})
class DrillDownMenuList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuListClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuItem]',
  hostDirectives: [{ directive: DrillDownMenuItemPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'drill-down-menu-level-item', '[class]': 'computedClass()' },
})
class DrillDownMenuItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuLink]',
  hostDirectives: [
    { directive: DrillDownMenuLinkPrimitive, inputs: ['active', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'drill-down-menu-level-link', '[class]': 'computedClass()' },
})
class DrillDownMenuLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuLinkClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrillDownMenuTrigger]',
  hostDirectives: [
    {
      directive: DrillDownMenuTriggerPrimitive,
      inputs: ['value', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'drill-down-menu-level-trigger', '[class]': 'computedClass()' },
})
class DrillDownMenuTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(drillDownMenuTriggerClassName, this.userClass()),
  )
}

export {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
  DrillDownMenuBack,
  DrillDownMenuTitle,
  DrillDownMenuList,
  DrillDownMenuItem,
  DrillDownMenuLink,
  DrillDownMenuTrigger,
}
