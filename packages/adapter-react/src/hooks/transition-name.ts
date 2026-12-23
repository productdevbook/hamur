import { checkTransitionName } from "hamur/adapter"

export function transitionName(name: string): { style: { viewTransitionName: string } } {
  return { style: { viewTransitionName: checkTransitionName(name) } }
}
