import { serve } from "hamur/adapter/internal"
import { compileSvelte } from "./plugin.ts"

serve((input: Parameters<typeof compileSvelte>) => compileSvelte(...input))
