/// <reference path="../env.d.ts" />
import options from "#hamur/image/options"
import type { ImageProvider } from "../types.ts"
import { createVercelProvider } from "./vercel-url.ts"

const provider: ImageProvider = createVercelProvider(options.widths)

export default provider
