import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  alertActionClassName,
  alertDescriptionClassName,
  alertTitleClassName,
  alertVariants,
} from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'

type AlertVariants = VariantProps<typeof alertVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAlert]',
  host: { 'data-slot': 'alert', role: 'alert', '[class]': 'computedClass()' },
})
class Alert {
  readonly variant = input<AlertVariants['variant']>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertVariants({ variant: this.variant() }), this.userClass()),
  )
}

@Directive({
  selector: '[uiAlertTitle]',
  host: { 'data-slot': 'alert-title', '[class]': 'computedClass()' },
})
class AlertTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(alertTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiAlertDescription]',
  host: { 'data-slot': 'alert-description', '[class]': 'computedClass()' },
})
class AlertDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(alertDescriptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiAlertAction]',
  host: { 'data-slot': 'alert-action', '[class]': 'computedClass()' },
})
class AlertAction {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(alertActionClassName, this.userClass()))
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
