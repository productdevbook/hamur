import { Component } from "preact"
import type { ComponentChildren } from "preact"

interface Props {
  resetOn: unknown
  fallback: (error: unknown) => ComponentChildren | Promise<unknown>
  children?: ComponentChildren
}

interface Held {
  failed: boolean
  error: unknown
}

/** Shows its fallback, nothing while that is a promise, for an error below it until `resetOn` is another object, which every navigation and update builds. */
export class RouteBoundary extends Component<Props, Held> {
  state: Held = { failed: false, error: undefined }
  private failedFor: unknown

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  render() {
    if (this.state.failed) {
      this.failedFor ??= this.props.resetOn
      if (this.failedFor === this.props.resetOn) {
        const view = this.props.fallback(this.state.error)
        if (!(view instanceof Promise)) return view
        void view.then(() => this.forceUpdate())
        return null
      }
      this.failedFor = undefined
      this.state = { failed: false, error: undefined }
    }
    return this.props.children
  }
}

/** Errors a route boundary's own render threw, which no route boundary above may catch. */
export const rethrown = new WeakSet<object>()

/** Marks an error that comes up from its children and throws it again to the next boundary. */
export class Guard extends Component<{ children?: ComponentChildren }, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }

  static getDerivedStateFromError(error: unknown) {
    if (typeof error === "object" && error !== null) rethrown.add(error)
    return { failed: true, error }
  }

  render() {
    if (this.state.failed) throw this.state.error
    return this.props.children
  }
}
