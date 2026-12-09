type Listener<State> = (state: State) => void

/** Holds state and notifies subscribers. Adapters add their own reactivity on top. */
export class Store<State extends object> {
  private listeners = new Set<Listener<State>>()
  // Handles recursive `setState()` calls.
  private updateTick = 0

  constructor(public state: State) {}

  subscribe = (listener: Listener<State>) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setState(newState: State) {
    if (this.state === newState) {
      return
    }

    this.state = newState
    this.updateTick += 1

    const currentTick = this.updateTick
    for (const listener of this.listeners) {
      if (currentTick !== this.updateTick) {
        // A recursive `setState` call has already notified all listeners.
        return
      }
      listener(newState)
    }
  }

  /** Gives the state a new reference and notifies all subscribers. */
  notifyAll() {
    this.setState({ ...this.state })
  }

  update(changes: Partial<State>) {
    for (const key in changes) {
      if (!Object.is(this.state[key], changes[key])) {
        this.setState({ ...this.state, ...changes })
        return
      }
    }
  }

  set<Key extends keyof State>(key: Key, value: State[Key]) {
    if (!Object.is(this.state[key], value)) {
      this.setState({ ...this.state, [key]: value })
    }
  }
}
