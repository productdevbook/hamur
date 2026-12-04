import { whenVisible } from "../app/triggers/visible.ts"

/** The `"visible"` island directive. */
export default function visible(load: () => Promise<void>, _options: string | undefined, el: Element): void {
  void whenVisible(el).then(load)
}
