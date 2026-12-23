import type {
  AnyInstance,
  OptionsOf,
  Primitive,
  PrimitiveOptions,
} from '@hamur/ui-core/primitive/index'

/**
 * A component whose part is the Root of another one, with some of that Root's options its own.
 * The owner's dom module says which with a `BoundRoot`; a renderer renders the other component's
 * Root itself, with the part's props and then these, so they win.
 */
export type BoundRoot<P extends Primitive> = (
  view: ReturnType<AnyInstance['view']>,
  api: AnyInstance['api'],
) => Partial<OptionsOf<PrimitiveOptions<P>>>

/** The bound options now: what a renderer spreads over the part's props. */
export const getBoundOptions = <P extends Primitive>(owner: AnyInstance, bound: BoundRoot<P>) =>
  bound(owner.view(undefined), owner.api)

/**
 * Keeps `inner`, the instance of the rendered Root, on the bound options over the part's own
 * (`getProps`), for a renderer that holds the instance. Returns the stop.
 */
export function bindRoot<P extends Primitive>(
  owner: AnyInstance,
  inner: AnyInstance,
  bound: BoundRoot<P>,
  getProps: () => object = () => ({}),
) {
  return owner.watch((tracker) => {
    inner.update({ ...getProps(), ...bound(owner.view(tracker), owner.api) } as never)
  })
}
