import { addServer, createResolver } from "hamur/kit"
import type { I18nSetup } from "../types.ts"

export const setupServer: I18nSetup = (options) => {
  const mode = options.domains
    ? ""
    : options.detect.redirect === "root"
      ? "-root"
      : options.detect.redirect === "all" && options.strategy !== "no_prefix"
        ? "-all"
        : ""
  const door = "./door" + mode + (options.catalog === undefined ? "" : "-catalog") + ".ts"
  addServer(createResolver(import.meta.url).resolve(door))
}
