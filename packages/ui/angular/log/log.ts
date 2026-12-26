import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  LogRoot as LogRootPrimitive,
  LogViewport as LogViewportPrimitive,
  LogContent as LogContentPrimitive,
  LogItem as LogItemPrimitive,
  LogJumpToEnd as LogJumpToEndPrimitive,
  LogStatus as LogStatusPrimitive,
} from '@hamur/ui-angular/log'
import {
  logClassName,
  logContentClassName,
  logItemClassName,
  logJumpToEndClassName,
  logStatusClassName,
  logViewportClassName,
} from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiLog]',
  hostDirectives: [
    {
      directive: LogRootPrimitive,
      inputs: [
        'following',
        'defaultFollowing',
        'endThreshold',
        'announce',
        'announceDelay',
        'announceLimit',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['followingChange'],
    },
  ],
  host: { 'data-slot': 'log', '[class]': 'computedClass()' },
})
class Log {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(logClassName, this.userClass()))
}

@Directive({
  selector: '[uiLogViewport]',
  hostDirectives: [
    { directive: LogViewportPrimitive, inputs: ['renderBeforeHydration', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'log-viewport', '[class]': 'computedClass()' },
})
class LogViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(logViewportClassName, this.userClass()))
}

@Directive({
  selector: '[uiLogContent]',
  hostDirectives: [{ directive: LogContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'log-content', '[class]': 'computedClass()' },
})
class LogContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(logContentClassName, this.userClass()))
}

@Directive({
  selector: '[uiLogItem]',
  hostDirectives: [
    { directive: LogItemPrimitive, inputs: ['pending', 'announce', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'log-item', '[class]': 'computedClass()' },
})
class LogItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(logItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiLogJumpToEnd]',
  hostDirectives: [
    {
      directive: LogJumpToEndPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'log-jump-to-end', '[class]': 'computedClass()' },
})
class LogJumpToEnd {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      logJumpToEndClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiLogStatus]',
  hostDirectives: [{ directive: LogStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'log-status', '[class]': 'computedClass()' },
})
class LogStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(logStatusClassName, this.userClass()))
}

export { Log, LogContent, LogItem, LogJumpToEnd, LogStatus, LogViewport }
