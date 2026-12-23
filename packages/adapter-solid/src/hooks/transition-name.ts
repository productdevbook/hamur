import { checkTransitionName } from "hamur/adapter"

export function transitionName(name: string): { style: { "view-transition-name": string } } {
  return { style: { "view-transition-name": checkTransitionName(name) } }
}
