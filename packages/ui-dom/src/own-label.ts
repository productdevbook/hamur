import type { AttrNames } from '@hamur/ui-core/primitive/index'

interface LabelledView {
  readonly field: { readonly id: string | undefined }
  readonly hydrated: boolean
  readonly labelId: string | undefined
}
interface LabelledOptions {
  readonly id?: string | undefined
}

/** The instances (by the owner their parts share) whose Label was rendered. */
const rendered = /* @__PURE__ */ new WeakSet<object>()

const idOf = (state: LabelledView, options: LabelledOptions) =>
  `${options.id ?? state.field.id}-label`

/** The `id` of a control's own Label, which also notes that the control has one. */
export const ownLabelId = {
  '~names': ['id'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: object,
    state: LabelledView,
    options: LabelledOptions,
  ) => {
    rendered.add(owner)
    out[name] = idOf(state, options)
  },
} as unknown as AttrNames<any, any, any>

/**
 * The id of the control's own Label for a part that renders after it: the mounted Label's, or,
 * until the root hydrates, the one the Label rendered, so the server HTML names the part too.
 * `undefined` for a part that renders before the Label, so no absent id is named.
 */
export const resolveOwnLabel = (owner: object, state: LabelledView, options: LabelledOptions) =>
  state.labelId ?? (rendered.has(owner) && !state.hydrated ? idOf(state, options) : undefined)
