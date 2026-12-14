import { expect, test } from "bun:test"
import type { ImageModifiers, ModifiersIn, ProviderChoiceIn } from "./types.ts"

type Registry = { none: never; contentful: never; cloudinary: "rotate" | "background" | "blur"; mine: string }

const choose = (choice: ProviderChoiceIn<Registry>) => choice

test("modifiers are typed by the provider beside them, and take every key where no single built-in provider is named", () => {
  choose({ provider: "cloudinary", modifiers: { width: 300, quality: 80, blur: 20, background: "#fff", rotate: 90 } })
  choose({ provider: "contentful", modifiers: { width: 300, fit: "cover", format: "webp" } })
  choose({ provider: "mine", modifiers: { anything: 1 } })
  choose({ modifiers: { blur: 20, anything: 1 } })
  // @ts-expect-error contentful lists no blur
  choose({ provider: "contentful", modifiers: { blur: 20 } })
  // @ts-expect-error a provider not in the registry
  choose({ provider: "imgx", modifiers: {} })
  const every: ModifiersIn<Registry, keyof Registry> = { anything: 1 }
  const before: ModifiersIn<{}, string> = { anything: 1 }
  const unregistered: ProviderChoiceIn<{}> = { provider: "any", modifiers: { anything: 1 } }
  const typed: ModifiersIn<Registry, "cloudinary"> = { blur: 3 }
  const plain: ImageModifiers = typed
  expect([every.anything, before.anything, unregistered.modifiers?.anything, plain.blur]).toEqual([1, 1, 1, 3])
})
