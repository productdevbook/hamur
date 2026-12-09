import { Directive, booleanAttribute, input } from '@angular/core'
import type { SlotStateOf } from '@hamur/ui-core/primitive/index'
import { treeGroupPrimitive as PRIMITIVE } from '@hamur/ui-dom/tree'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectPart, providePrimitive } from '../internals/primitive'
import { injectTreeGroup, provideTreeGroup } from './treeParts'

export type TreeGroupState = SlotStateOf<typeof PRIMITIVE, 'panel'>

/**
 * The children of an item, a Collapsible of its own (`treeGroupPrimitive`): open while the item is
 * expanded. Apply it to a `div` inside `hamurTreeItem`, after its `hamurTreeItemContent`.
 */
@Directive({
  selector: '[hamurTreeGroup], [hamurTreeSelectGroup]',
  exportAs: 'hamurTreeGroup, hamurTreeSelectGroup',
  providers: [providePrimitive(PRIMITIVE), provideTreeGroup],
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.role]': "part.attr('role')",
    '[attr.data-open]': "part.attr('data-open')",
    '[attr.data-closed]': "part.attr('data-closed')",
    '[attr.data-starting-style]': "part.attr('data-starting-style')",
    '[attr.data-ending-style]': "part.attr('data-ending-style')",
    '[attr.hidden]': "part.attr('hidden')",
  },
})
export class TreeGroup {
  /**
   * Whether the browser's find-in-page can find the items of a closed group, which then opens
   * (`hidden="until-found"`). Overrides `keepMounted`.
   */
  readonly hiddenUntilFound = input<boolean, unknown>(false, {
    transform: booleanAttribute,
  })
  /** Whether the group stays in the document, hidden, while its item is closed. */
  readonly keepMounted = input<boolean, unknown>(false, {
    transform: booleanAttribute,
  })
  readonly className = input<ClassNameInput<TreeGroupState>>(undefined)
  readonly styleFn = input<StyleInput<TreeGroupState>>(undefined)
  protected readonly part = injectPart(PRIMITIVE, 'panel', this, injectTreeGroup(this))
  readonly state = this.part.state
}
