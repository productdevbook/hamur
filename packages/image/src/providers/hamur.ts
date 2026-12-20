/// <reference path="../env.d.ts" />
import options from "#hamur/image/options"
import sources from "#hamur/image/sources"
import type { ImageProvider } from "../types.ts"
import { createHamurProvider } from "./hamur-url.ts"

const provider: ImageProvider = createHamurProvider(sources, options.path, options.assetsDir)

export default provider
