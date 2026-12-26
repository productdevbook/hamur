import { Directive, computed, input } from '@angular/core'
import {
  LinkCardRoot as LinkCardRootPrimitive,
  LinkCardLink as LinkCardLinkPrimitive,
} from '@hamur/ui-angular/link-card'
import { linkCardClassName, linkCardLinkClassName } from '../../styles/link-card.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiLinkCard]',
  hostDirectives: [{ directive: LinkCardRootPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'link-card', '[class]': 'computedClass()' },
})
class LinkCard {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(linkCardClassName, this.userClass()))
}

@Directive({
  selector: '[uiLinkCardLink]',
  hostDirectives: [{ directive: LinkCardLinkPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'link-card-link', '[class]': 'computedClass()' },
})
class LinkCardLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(linkCardLinkClassName, this.userClass()))
}

export { LinkCard, LinkCardLink }
