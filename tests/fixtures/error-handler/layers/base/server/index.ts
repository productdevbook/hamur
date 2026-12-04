import { defineServer } from "hamur/server"
import { layerErrors, layerPages } from "./answers.ts"

export default defineServer({ error: layerErrors, render: layerPages })
