import { reloadApp } from "hamur/app"

export function reloadWithState(): boolean {
  return reloadApp({ force: true, persistState: true })
}
