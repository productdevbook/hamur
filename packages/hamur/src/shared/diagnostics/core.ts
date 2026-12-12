import { DIAGNOSTICS as config } from "./config.ts"
import { DIAGNOSTICS as build } from "./build.ts"
import { DIAGNOSTICS as server } from "./server.ts"
import { DIAGNOSTICS as client } from "./client.ts"

export const CORE = { ...config, ...build, ...server, ...client }
