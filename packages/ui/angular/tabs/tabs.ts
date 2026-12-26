import { Directive, computed, input } from '@angular/core'
import {
  TabsList as TabsListPrimitive,
  TabsPanel as TabsPanelPrimitive,
  TabsRoot as TabsRootPrimitive,
  TabsTab as TabsTabPrimitive,
} from '@hamur/ui-angular/tabs'
import type { VariantProps } from 'class-variance-authority'
import {
  tabsClassName,
  tabsContentClassName,
  tabsListVariants,
  tabsTriggerClassName,
} from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'

type TabsListVariants = VariantProps<typeof tabsListVariants>
type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiTabs defaultValue="account" orientation="vertical">`: `orientation` reaches the Base UI
 * root (`horizontal` by default, as React's), which writes the `data-orientation` the classes key
 * on and makes the arrow keys follow it.
 */
@Directive({
  selector: '[uiTabs]',
  hostDirectives: [
    {
      directive: TabsRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'orientation',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'tabs', '[class]': 'computedClass()' },
})
class Tabs {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tabsClassName, this.userClass()))
}

@Directive({
  selector: '[uiTabsList]',
  hostDirectives: [
    {
      directive: TabsListPrimitive,
      inputs: ['activateOnFocus', 'loopFocus', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'tabs-list',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class TabsList {
  readonly variant = input<TabsListVariants['variant']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tabsListVariants({ variant: this.variant() }), this.userClass()),
  )
}

@Directive({
  selector: '[uiTabsTrigger]',
  hostDirectives: [
    {
      directive: TabsTabPrimitive,
      inputs: ['value', 'disabled', 'id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tabs-trigger', '[class]': 'computedClass()' },
})
class TabsTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tabsTriggerClassName, this.userClass()))
}

@Directive({
  selector: '[uiTabsContent]',
  hostDirectives: [
    {
      directive: TabsPanelPrimitive,
      inputs: ['value', 'keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tabs-content', '[class]': 'computedClass()' },
})
class TabsContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tabsContentClassName, this.userClass()))
}

export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants }
