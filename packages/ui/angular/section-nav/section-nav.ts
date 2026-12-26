import { Directive, computed, input } from '@angular/core'
import {
  SectionNavRoot as SectionNavRootPrimitive,
  SectionNavList as SectionNavListPrimitive,
  SectionNavItem as SectionNavItemPrimitive,
  SectionNavLink as SectionNavLinkPrimitive,
  SectionNavIndicator as SectionNavIndicatorPrimitive,
} from '@hamur/ui-angular/section-nav'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavLinkClassName,
  sectionNavIndicatorClassName,
} from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiSectionNav]',
  hostDirectives: [
    {
      directive: SectionNavRootPrimitive,
      inputs: ['navigationKeys', 'scrollActiveIntoView', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'section-nav', '[class]': 'computedClass()' },
})
class SectionNav {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(sectionNavClassName, this.userClass()))
}

@Directive({
  selector: '[uiSectionNavList]',
  hostDirectives: [{ directive: SectionNavListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'section-nav-list', '[class]': 'computedClass()' },
})
class SectionNavList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(sectionNavListClassName, this.userClass()))
}

@Directive({
  selector: '[uiSectionNavItem]',
  hostDirectives: [{ directive: SectionNavItemPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'section-nav-item', '[class]': 'computedClass()' },
})
class SectionNavItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(sectionNavItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiSectionNavLink]',
  hostDirectives: [
    { directive: SectionNavLinkPrimitive, inputs: ['active', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'section-nav-item-link', '[class]': 'computedClass()' },
})
class SectionNavLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(sectionNavLinkClassName, this.userClass()))
}

@Directive({
  selector: '[uiSectionNavIndicator]',
  hostDirectives: [
    {
      directive: SectionNavIndicatorPrimitive,
      inputs: ['renderBeforeHydration', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'section-nav-indicator', '[class]': 'computedClass()' },
})
class SectionNavIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(sectionNavIndicatorClassName, this.userClass()),
  )
}

export { SectionNav, SectionNavList, SectionNavItem, SectionNavLink, SectionNavIndicator }
