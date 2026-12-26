import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  ReasoningDisclosureRoot as ReasoningDisclosureRootPrimitive,
  ReasoningDisclosureTrigger as ReasoningDisclosureTriggerPrimitive,
  ReasoningDisclosureTime as ReasoningDisclosureTimePrimitive,
  ReasoningDisclosurePanel as ReasoningDisclosurePanelPrimitive,
  ReasoningDisclosureViewport as ReasoningDisclosureViewportPrimitive,
  ReasoningDisclosureStatus as ReasoningDisclosureStatusPrimitive,
} from '@hamur/ui-angular/reasoning-disclosure'
import {
  reasoningDisclosureClassName,
  reasoningDisclosurePanelClassName,
  reasoningDisclosureStatusClassName,
  reasoningDisclosureTimeClassName,
  reasoningDisclosureTriggerClassName,
  reasoningDisclosureViewportClassName,
} from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiReasoningDisclosure]',
  hostDirectives: [
    {
      directive: ReasoningDisclosureRootPrimitive,
      inputs: [
        'status',
        'open',
        'defaultOpen',
        'openWhileRunning',
        'closeWhenDone',
        'closeDelay',
        'duration',
        'startedAt',
        'labels',
        'locale',
        'disabled',
        'className',
        'styleFn',
      ],
      outputs: ['openChange', 'durationChange'],
    },
  ],
  host: { 'data-slot': 'reasoning-disclosure', '[class]': 'computedClass()' },
})
class ReasoningDisclosure {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(reasoningDisclosureClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiReasoningDisclosureTrigger]',
  hostDirectives: [
    {
      directive: ReasoningDisclosureTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'reasoning-disclosure-trigger', '[class]': 'computedClass()' },
})
class ReasoningDisclosureTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('default')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      reasoningDisclosureTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiReasoningDisclosureTime]',
  hostDirectives: [
    { directive: ReasoningDisclosureTimePrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'reasoning-disclosure-time', '[class]': 'computedClass()' },
})
class ReasoningDisclosureTime {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(reasoningDisclosureTimeClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiReasoningDisclosurePanel]',
  hostDirectives: [
    {
      directive: ReasoningDisclosurePanelPrimitive,
      inputs: ['hiddenUntilFound', 'keepMounted', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'reasoning-disclosure-panel', '[class]': 'computedClass()' },
})
class ReasoningDisclosurePanel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(reasoningDisclosurePanelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiReasoningDisclosureViewport]',
  hostDirectives: [
    {
      directive: ReasoningDisclosureViewportPrimitive,
      inputs: ['endThreshold', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'reasoning-disclosure-viewport', '[class]': 'computedClass()' },
})
class ReasoningDisclosureViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(reasoningDisclosureViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiReasoningDisclosureStatus]',
  hostDirectives: [
    { directive: ReasoningDisclosureStatusPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'reasoning-disclosure-status', '[class]': 'computedClass()' },
})
class ReasoningDisclosureStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(reasoningDisclosureStatusClassName, this.userClass()),
  )
}

export {
  ReasoningDisclosure,
  ReasoningDisclosurePanel,
  ReasoningDisclosureStatus,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
}
