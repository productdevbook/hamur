/// <reference path="../env.d.ts" />
import { pages } from "#hamur/cms/outputs"
import { baseURL } from "#hamur/cms/tenancy"
import { queryCollection } from "@hamur/content/server"
import { createOutputs } from "./outputs.ts"

/** The app's outputs of its db page collections. */
export const outputs = createOutputs({ pages, baseURL, query: (event, name) => queryCollection(event, name) })
