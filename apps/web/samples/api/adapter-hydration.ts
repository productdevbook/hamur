import { failHydration, lazyModule, replayInteraction, whenTriggered } from "hamur/adapter"

const read = lazyModule(async () => ({ text: "Welcome" }))

export function render(pending: Promise<void>[]) {
  return read((loading) => pending.push(loading))?.text ?? ""
}

export async function activate(el: Element, hydrate: () => Promise<void>) {
  await whenTriggered(el, "interaction")
  try {
    await hydrate()
  } catch (error) {
    failHydration(el)
    throw error
  }
  replayInteraction(el)
}
