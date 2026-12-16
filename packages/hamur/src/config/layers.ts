import { basename } from "node:path"
import type { Layer } from "./types.ts"

/** What `#server/<name>` calls the layer. */
export const layerName = (layer: Layer): string => layer.name ?? basename(layer.rootDir)
