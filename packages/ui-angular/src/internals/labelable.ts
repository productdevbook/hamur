import { InjectionToken, computed, inject, signal, untracked } from '@angular/core'
import { mergeDescribedBy, pickControlId } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'
import { createBaseUiId } from './ids'

/** The label, control id and description ids shared by the parts of a Field or a Field.Item. */
export class Labelable {
  readonly defaultId = createBaseUiId()
  readonly controlIdState = signal<string | null | undefined>(this.defaultId)
  readonly labelId = signal<string | undefined>(undefined)
  readonly messageIds = signal<string[]>([])
  readonly provided: boolean
  private readonly registrations = new Map<symbol, string | null>()

  constructor(
    private readonly parent: Labelable | null,
    provided = true,
  ) {
    this.provided = provided
  }

  readonly controlId = computed(() => {
    if (!this.provided) {
      return undefined
    }
    const state = this.controlIdState()
    return state === undefined ? this.defaultId : state
  })

  registerControlId(source: symbol, nextId: string | null | undefined) {
    if (nextId === undefined) {
      this.registrations.delete(source)
    } else {
      this.registrations.set(source, nextId)
    }
    this.controlIdState.set(pickControlId(this.registrations, untracked(this.controlIdState)))
  }

  resetControlId() {
    if (this.registrations.size === 0) {
      this.controlIdState.set(this.defaultId)
    }
  }

  /** What the Field primitive reads of a scope (`FieldScope`). */
  readonly forAttribute = 'for'

  setLabelId = (
    update: string | undefined | ((current: string | undefined) => string | undefined),
  ) => this.labelId.update((current) => (typeof update === 'function' ? update(current) : update))

  setMessageIds = (update: (ids: string[]) => string[]) => this.messageIds.update(update)

  getDescriptionProps = (props: Props) =>
    mergeDescribedBy(props, this.parent?.messageIds() ?? [], this.messageIds())
}

export const LABELABLE = new InjectionToken<Labelable>('BaseUiLabelable')

/** Provider for a part that owns a labelable scope (Field.Root, Field.Item). */
export const provideLabelable = {
  provide: LABELABLE,
  useFactory: () => new Labelable(inject(LABELABLE, { skipSelf: true, optional: true })),
}

const DEFAULT_LABELABLE = new Labelable(null, false)

export function injectLabelable() {
  return inject(LABELABLE, { optional: true }) ?? DEFAULT_LABELABLE
}

/** A scope of a component's own: inside a Field the Field's names the control, as a scope of its own would cut its label off. */
export const provideScopedLabelable = {
  provide: LABELABLE,
  useFactory: () => {
    const parent = inject(LABELABLE, { skipSelf: true, optional: true })
    return parent?.provided ? parent : new Labelable(null)
  },
}
