import { Component, Directive, computed, input } from '@angular/core'
import {
  MarqueeContent as MarqueeContentPrimitive,
  MarqueeContentElement as MarqueeContentElementPrimitive,
  MarqueePlayControl as MarqueePlayControlPrimitive,
  MarqueeRoot as MarqueeRootPrimitive,
  MarqueeViewport as MarqueeViewportPrimitive,
} from '@hamur/ui-angular/marquee'
import type { MarqueeContentContext } from '@hamur/ui-angular/marquee'
import type { VariantProps } from 'class-variance-authority'
import {
  marqueeClassName,
  marqueeContentClassName,
  marqueePlayControlClassName,
  marqueePlayControlPauseClassName,
  marqueePlayControlPlayClassName,
  marqueeViewportClassName,
} from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiMarquee]',
  hostDirectives: [
    {
      directive: MarqueeRootPrimitive,
      inputs: [
        'playing',
        'defaultPlaying',
        'orientation',
        'reverse',
        'speed',
        'loopCount',
        'overflowOnly',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['playingChange', 'loopComplete', 'complete'],
    },
  ],
  host: { 'data-slot': 'marquee', '[class]': 'computedClass()' },
})
class Marquee {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(marqueeClassName, this.userClass()))
}

@Component({
  selector: '[uiMarqueePlayControl]',
  hostDirectives: [
    { directive: MarqueePlayControlPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'marquee-play-control', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="pauseClassName"
      >
        <rect x="14" y="3" width="5" height="18" rx="1" />
        <rect x="5" y="3" width="5" height="18" rx="1" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="playClassName"
      >
        <path
          d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
        />
      </svg>
    </ng-content>
  `,
})
class MarqueePlayControl {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly pauseClassName = marqueePlayControlPauseClassName
  protected readonly playClassName = marqueePlayControlPlayClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      marqueePlayControlClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMarqueeViewport]',
  hostDirectives: [{ directive: MarqueeViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'marquee-viewport', '[class]': 'computedClass()' },
})
class MarqueeViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(marqueeViewportClassName, this.userClass()))
}

@Directive({
  selector: 'ng-template[uiMarqueeContent]',
  hostDirectives: [MarqueeContentPrimitive],
})
class MarqueeContentTemplate {
  static ngTemplateContextGuard(
    _directive: MarqueeContentTemplate,
    _context: unknown,
  ): _context is MarqueeContentContext {
    return true
  }
}

@Directive({
  selector: '[uiMarqueeContentElement]',
  hostDirectives: [
    {
      directive: MarqueeContentElementPrimitive,
      inputs: ['hamurMarqueeContentElement: uiMarqueeContentElement', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'marquee-content', '[class]': 'computedClass()' },
})
class MarqueeContentElement {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(marqueeContentClassName, this.userClass()))
}

const MarqueeContent = [MarqueeContentTemplate, MarqueeContentElement] as const

export {
  Marquee,
  MarqueeContent,
  MarqueeContentElement,
  MarqueeContentTemplate,
  MarqueePlayControl,
  MarqueeViewport,
}
