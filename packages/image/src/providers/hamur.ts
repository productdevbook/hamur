/// <reference path="../env.d.ts" />
import sources from "#hamur/image/sources"
import type { ImageProvider } from "../types.ts"
import { createHamurProvider } from "./hamur-url.ts"

const provider: ImageProvider = createHamurProvider(sources)

export default provider
