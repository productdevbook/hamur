import { Directive, computed, input } from '@angular/core'
import {
  HeaderRoot as HeaderRootPrimitive,
  HeaderRow as HeaderRowPrimitive,
} from '@hamur/ui-angular/header'
import { headerClassName, headerRowClassName } from '../../styles/header.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiHeader]',
  hostDirectives: [
    {
      directive: HeaderRootPrimitive,
      inputs: ['scrollPadding', 'className', 'styleFn'],
      outputs: ['stuckChange'],
    },
  ],
  host: { 'data-slot': 'header', '[class]': 'computedClass()' },
})
class Header {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(headerClassName, this.userClass()))
}

@Directive({
  selector: '[uiHeaderRow]',
  hostDirectives: [
    {
      directive: HeaderRowPrimitive,
      inputs: ['scrollPolicy', 'className', 'styleFn'],
      outputs: ['hiddenChange', 'compactChange'],
    },
  ],
  host: { 'data-slot': 'header-row', '[class]': 'computedClass()' },
})
class HeaderRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(headerRowClassName, this.userClass()))
}

export { Header, HeaderRow }
