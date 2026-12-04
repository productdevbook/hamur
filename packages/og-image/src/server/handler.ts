/// <reference path="../env.d.ts" />
import config from "#hamur/og-image/config"
import fonts from "#hamur/og-image/fonts"
import raster from "#hamur/og-image/raster"
import { env } from "#hamur/env/source"
import { defineHandler, definePlugin, useStorage } from "hamur/server"
import type { RasterJob } from "../raster/job.ts"
import { loadTemplate, templateSite } from "./render.ts"
import { answerImage } from "./route.ts"
import { ogSecret } from "./sign.ts"

const dev = import.meta.dev === true

/** `ogImage.runtime` without a usable `HAMUR_OG_SECRET` stops the server at load; `hamur dev` signs nothing. */
export const checkSecret = definePlugin(() => {
  if (config.runtime && !dev) ogSecret(env)
})

export const ogImageRoute = defineHandler({
  route: "/_hamur/og/**:path",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const site = templateSite(event)
    const origin = new URL(event.request.url).origin
    const rasteriser = raster
    return answerImage(event.request, {
      config,
      dev,
      ...(config.runtime && !dev ? { secret: ogSecret(env) } : {}),
      template: loadTemplate,
      site,
      fonts,
      ...(rasteriser
        ? {
            rasterise: (job: RasterJob) =>
              rasteriser(job, {
                origin,
                ...(site.url === undefined ? {} : { site: site.url }),
                ...(event.runtime.env ? { env: event.runtime.env as Record<string, unknown> } : {}),
              }),
          }
        : {}),
      ...(dev
        ? {}
        : {
            cache: {
              get: (key: string) => useStorage("cache").getItemRaw(key),
              set: (key: string, bytes: Uint8Array) => useStorage("cache").setItemRaw(key, bytes),
            },
          }),
    })
  },
})
