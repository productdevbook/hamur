import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  hooks: {
    "pages:extend": (routes) => {
      for (const route of routes) console.log(route.path)
    },
    "prerender:routes": (routes) => void routes.add("/offline"),
    "build:manifest": (manifest, { metafile }) => {
      for (const [chunk, output] of Object.entries(metafile.outputs))
        if (output.exports.includes("default")) console.log(`${manifest.publicPath ?? "/_hamur/"}${chunk.slice(2)}`)
    },
    "build:done": ({ report }) => console.log(report),
  },
}))
