/// <reference path="../env.d.ts" />
import searches from "#hamur/content/search"
import { definePlugin } from "hamur/app"
import { setSearchLoaders } from "./search-loaders.ts"

export default definePlugin(() => setSearchLoaders(searches))
