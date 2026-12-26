import { Directive, computed, input } from '@angular/core'
import {
  BottomNavigationRoot as BottomNavigationRootPrimitive,
  BottomNavigationList as BottomNavigationListPrimitive,
  BottomNavigationItem as BottomNavigationItemPrimitive,
  BottomNavigationLink as BottomNavigationLinkPrimitive,
  BottomNavigationIcon as BottomNavigationIconPrimitive,
  BottomNavigationLabel as BottomNavigationLabelPrimitive,
  BottomNavigationBadge as BottomNavigationBadgePrimitive,
} from '@hamur/ui-angular/bottom-navigation'
import {
  bottomNavigationClassName,
  bottomNavigationListClassName,
  bottomNavigationItemClassName,
  bottomNavigationLinkClassName,
  bottomNavigationIconClassName,
  bottomNavigationLabelClassName,
  bottomNavigationBadgeClassName,
} from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiBottomNavigation]',
  hostDirectives: [
    {
      directive: BottomNavigationRootPrimitive,
      inputs: ['collapseOnScroll', 'scrollContainer', 'navigationKeys', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'bottom-navigation', '[class]': 'computedClass()' },
})
class BottomNavigation {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(bottomNavigationClassName, this.userClass()))
}

@Directive({
  selector: '[uiBottomNavigationList]',
  hostDirectives: [{ directive: BottomNavigationListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'bottom-navigation-list', '[class]': 'computedClass()' },
})
class BottomNavigationList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationListClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiBottomNavigationItem]',
  hostDirectives: [{ directive: BottomNavigationItemPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'bottom-navigation-item', '[class]': 'computedClass()' },
})
class BottomNavigationItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiBottomNavigationLink]',
  hostDirectives: [
    { directive: BottomNavigationLinkPrimitive, inputs: ['active', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'bottom-navigation-item-link', '[class]': 'computedClass()' },
})
class BottomNavigationLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationLinkClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiBottomNavigationIcon]',
  hostDirectives: [{ directive: BottomNavigationIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'bottom-navigation-item-icon', '[class]': 'computedClass()' },
})
class BottomNavigationIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationIconClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiBottomNavigationLabel]',
  hostDirectives: [
    { directive: BottomNavigationLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'bottom-navigation-item-label', '[class]': 'computedClass()' },
})
class BottomNavigationLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiBottomNavigationBadge]',
  hostDirectives: [
    { directive: BottomNavigationBadgePrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'bottom-navigation-item-badge', '[class]': 'computedClass()' },
})
class BottomNavigationBadge {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(bottomNavigationBadgeClassName, this.userClass()),
  )
}

export {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
  BottomNavigationLink,
  BottomNavigationIcon,
  BottomNavigationLabel,
  BottomNavigationBadge,
}
