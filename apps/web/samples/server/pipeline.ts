import { defineServer } from "hamur/server"
import { pipeline, staticFiles, routeRules, serverRoutes, pages, notFound } from "hamur/pipeline"
import { health } from "./health-stage.ts"

export default defineServer({
  fetch: pipeline(health, staticFiles(), routeRules(), serverRoutes(), pages(), notFound()),
})
