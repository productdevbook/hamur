/// <reference path="./virtual-config.d.ts" />
import { files } from "#hamur/markdown-prose"
import { definePlugin } from "../app/plugin.ts"
import { setProseFiles } from "../app/prose-files.ts"

export default definePlugin(() => setProseFiles(files))
