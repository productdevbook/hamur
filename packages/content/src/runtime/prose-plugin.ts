/// <reference path="../env.d.ts" />
import { prose } from "#hamur/markdown-components"
import { definePlugin } from "hamur/app"
import { setProseFiles } from "../adapters/prose.ts"

export default definePlugin(() => setProseFiles(prose))
