/**
 * The form side of the lists (Listbox, Select, Combobox, Autocomplete), kept out of `form.ts` so
 * the controls that have a `hiddenInput` do not carry it: a root with no `hiddenInput` capability
 * gets detached inputs from its own slots (`slots`), or from one it writes itself (`write`), and
 * the entries of a multiple value; the Field validates the main input.
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { DEFAULT_FIELD, FIELD, FormControl, contextOf, detachedInput, followContext } from './form'
import type { FieldLike } from '@hamur/ui-dom/primitive/fieldControl'

export interface FormInputs {
  /** The slots bound to detached inputs: no elements of their own. */
  readonly slots?: readonly string[]
  readonly main: string
  readonly tag?: 'textarea' | undefined
  /** An input no slot renders: written from the instance whenever it changes. */
  write?(view: { state: unknown; options: unknown }, input: HTMLInputElement): void
  /** The entries a form submits besides the input's (a multiple value's). */
  entries?(instance: AnyInstance): readonly (readonly [string, string | File])[]
}

export function listForm(inputs: FormInputs): typeof FormControl {
  return class extends FormControl {
    static override hidden = inputs.slots ?? []
    protected override main = inputs.main
    protected override tag: 'input' | 'textarea' = inputs.tag ?? 'input'

    protected override slots() {
      return [...(inputs.slots ?? [])]
    }

    protected override entries() {
      return inputs.entries?.(this.instance) ?? []
    }

    protected override also(cleanups: (() => void)[]) {
      const { write } = inputs
      if (write) {
        const input = detachedInput(this.element, () => {})
        this.inputs.set(this.main, input)
        cleanups.push(
          this.instance.watch((tracker) => {
            write(this.instance.view(tracker), input)
            this.syncForm()
          }),
        )
      }
      const hold = () =>
        this.holdInputRef(
          (contextOf(this.element, FIELD)?.value as FieldLike | undefined) ?? DEFAULT_FIELD,
        )
      cleanups.push(followContext(this.element, FIELD, hold), () => this.releaseRef?.())
      hold()
    }
  }
}
