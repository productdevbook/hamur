import { Store } from '@hamur/ui-core'

/** A store that ignores writes, for detached triggers while no Root is attached. */
export class NullPopupStore<
  State extends object,
  Context,
  Selectors extends Record<string, (state: any, ...args: any[]) => any>,
> extends Store<State> {
  constructor(
    state: State,
    public readonly context: Context,
    private selectors: Selectors,
  ) {
    super(state)
  }

  override setState() {}
  override update() {}
  override set() {}
  setOpen() {}

  select(key: keyof Selectors, ...args: any[]) {
    return this.selectors[key](this.state, ...args)
  }

  read(key: keyof Selectors, ...args: any[]) {
    return this.select(key, ...args)
  }
}
