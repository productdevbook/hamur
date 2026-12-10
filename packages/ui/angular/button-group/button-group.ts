import { Directive, computed, input } from '@angular/core'
import type { SeparatorOrientation } from '@hamur/ui-angular/separator'
import { useRender } from '@hamur/ui-angular/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  buttonGroupSeparatorClassName,
  buttonGroupTextClassName,
  buttonGroupVariants,
} from '../../styles/button-group.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator/separator.ts'

type ButtonGroupVariants = VariantProps<typeof buttonGroupVariants>
type ClassValue = Parameters<typeof cn>[number]

/** `<div uiButtonGroup orientation="vertical">`. */
@Directive({
  selector: '[uiButtonGroup]',
  host: {
    role: 'group',
    'data-slot': 'button-group',
    '[attr.data-orientation]': 'orientation()',
    '[class]': 'computedClass()',
  },
})
class ButtonGroup {
  readonly orientation = input<ButtonGroupVariants['orientation']>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonGroupVariants({ orientation: this.orientation() }), this.userClass()),
  )
}

/**
 * `<div uiButtonGroupText>`. The state of `useRender` gives `data-slot`; React's
 * `render={<label />}` is the element the template writes: `<label uiButtonGroupText for="url">`.
 */
@Directive({ selector: '[uiButtonGroupText]' })
class ButtonGroupText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  constructor() {
    useRender({
      state: { slot: 'button-group-text' },
      props: () => ({ className: cn(buttonGroupTextClassName, this.userClass()) }),
    })
  }
}

/** `<div uiButtonGroupSeparator>`: the Separator item, vertical unless `orientation` says not. */
@Directive({ selector: '[uiButtonGroupSeparator]' })
class ButtonGroupSeparator extends Separator {
  override readonly orientation = input<SeparatorOrientation>('vertical')

  protected override readonly slot = 'button-group-separator'
  protected override readonly partClass = buttonGroupSeparatorClassName
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants }
