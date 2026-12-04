import { icons } from "../runtime/index.ts"
import { createIcon } from "./solid-icon.ts"

export type { IconProps } from "../types.ts"
export type { SolidIconProps } from "./solid-icon.ts"

/** An icon of a collection by name, drawn as `<svg>` from the sanitised body, or as a `<span>` and one CSS rule. */
export const Icon = createIcon(icons)
