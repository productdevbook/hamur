import { Directive, computed, input } from '@angular/core'
import {
  ListDetailRoot as ListDetailRootPrimitive,
  ListDetailList as ListDetailListPrimitive,
  ListDetailItem as ListDetailItemPrimitive,
  ListDetailDetail as ListDetailDetailPrimitive,
  ListDetailTitle as ListDetailTitlePrimitive,
  ListDetailBack as ListDetailBackPrimitive,
  ListDetailEmpty as ListDetailEmptyPrimitive,
} from '@hamur/ui-angular/list-detail'
import {
  listDetailClassName,
  listDetailListClassName,
  listDetailItemClassName,
  listDetailDetailClassName,
  listDetailTitleClassName,
  listDetailBackClassName,
  listDetailEmptyClassName,
} from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiListDetail]',
  hostDirectives: [
    {
      directive: ListDetailRootPrimitive,
      inputs: ['value', 'defaultValue', 'initialFocus', 'finalFocus', 'className', 'styleFn'],
      outputs: ['valueChange', 'stackedChange'],
    },
  ],
  host: { 'data-slot': 'list-detail', '[class]': 'computedClass()' },
})
class ListDetail {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailClassName, this.userClass()))
}

@Directive({
  selector: '[uiListDetailList]',
  hostDirectives: [{ directive: ListDetailListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'list-detail-list', '[class]': 'computedClass()' },
})
class ListDetailList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailListClassName, this.userClass()))
}

@Directive({
  selector: '[uiListDetailItem]',
  hostDirectives: [
    {
      directive: ListDetailItemPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'list-detail-item', '[class]': 'computedClass()' },
})
class ListDetailItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiListDetailDetail]',
  hostDirectives: [{ directive: ListDetailDetailPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'list-detail-detail', '[class]': 'computedClass()' },
})
class ListDetailDetail {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailDetailClassName, this.userClass()))
}

@Directive({
  selector: '[uiListDetailTitle]',
  hostDirectives: [{ directive: ListDetailTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'list-detail-title', '[class]': 'computedClass()' },
})
class ListDetailTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiListDetailBack]',
  hostDirectives: [
    { directive: ListDetailBackPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'list-detail-back', '[class]': 'computedClass()' },
})
class ListDetailBack {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      listDetailBackClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiListDetailEmpty]',
  hostDirectives: [{ directive: ListDetailEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'list-detail-empty', '[class]': 'computedClass()' },
})
class ListDetailEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(listDetailEmptyClassName, this.userClass()))
}

export {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
}
