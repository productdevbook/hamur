import { checkTransitionName } from "hamur/adapter"

export function transitionName(name: string): string {
  return `view-transition-name: ${checkTransitionName(name)}`
}
