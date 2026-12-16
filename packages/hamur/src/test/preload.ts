import { registerConfigFiles } from "../config/config-file.ts"
import { useTestLoader } from "./loader.ts"

registerConfigFiles()
await useTestLoader()
