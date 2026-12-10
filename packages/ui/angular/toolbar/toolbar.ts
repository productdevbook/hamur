import { Directive, computed, input } from '@angular/core'
import {
  ToolbarButton as ToolbarButtonPrimitive,
  ToolbarGroup as ToolbarGroupPrimitive,
  ToolbarInput as ToolbarInputPrimitive,
  ToolbarLink as ToolbarLinkPrimitive,
  ToolbarRoot as ToolbarRootPrimitive,
  ToolbarSeparator as ToolbarSeparatorPrimitive,
} from '@hamur/ui-angular/toolbar'
import type { VariantProps } from 'class-variance-authority'
import {
  toolbarClassName,
  toolbarGroupClassName,
  toolbarInputClassName,
  toolbarSeparatorClassName,
} from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), styled from base-vega's
// neighbours (styles/toolbar.ts). Buttons and links take the `buttonVariants` the button item
// exports, ghost and link at size sm by default; they do not extend `Button`, whose host
// directive is the Base UI Button, not the toolbar's.

@Directive({
  selector: '[uiToolbar]',
  hostDirectives: [
    {
      directive: ToolbarRootPrimitive,
      inputs: ['disabled', 'orientation', 'loopFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'toolbar', '[class]': 'computedClass()' },
})
class Toolbar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toolbarClassName, this.userClass()))
}

@Directive({
  selector: '[uiToolbarGroup]',
  hostDirectives: [
    { directive: ToolbarGroupPrimitive, inputs: ['disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'toolbar-group', '[class]': 'computedClass()' },
})
class ToolbarGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toolbarGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiToolbarButton]',
  hostDirectives: [
    {
      directive: ToolbarButtonPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'toolbar-button', '[class]': 'computedClass()' },
})
class ToolbarButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/** `<a uiToolbarLink href="/docs">`. */
@Directive({
  selector: '[uiToolbarLink]',
  hostDirectives: [{ directive: ToolbarLinkPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'toolbar-link', '[class]': 'computedClass()' },
})
class ToolbarLink {
  readonly variant = input<ButtonVariants['variant']>('link')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/** `<input uiToolbarInput>`. */
@Directive({
  selector: '[uiToolbarInput]',
  hostDirectives: [
    {
      directive: ToolbarInputPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'toolbar-input', '[class]': 'computedClass()' },
})
class ToolbarInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toolbarInputClassName, this.userClass()))
}

/** `<div uiToolbarSeparator>`: Base UI gives it the opposite orientation of the bar. */
@Directive({
  selector: '[uiToolbarSeparator]',
  hostDirectives: [
    { directive: ToolbarSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'toolbar-separator', '[class]': 'computedClass()' },
})
class ToolbarSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toolbarSeparatorClassName, this.userClass()))
}

export { Toolbar, ToolbarButton, ToolbarGroup, ToolbarInput, ToolbarLink, ToolbarSeparator }
