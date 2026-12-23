import type { ComponentChildren } from "preact"
import { Component } from "preact"

interface RootBoundaryProps {
  report(error: unknown): void
  children: ComponentChildren
}

/** The root boundary: renders nothing for the tree that threw and reports it once the diff is done. */
export class RootBoundary extends Component<RootBoundaryProps, { failed?: ComponentChildren }> {
  override componentDidCatch(error: unknown): void {
    this.setState({ failed: this.props.children })
    const { report } = this.props
    queueMicrotask(() => report(error))
  }

  override render() {
    return this.state.failed === this.props.children ? null : this.props.children
  }
}
