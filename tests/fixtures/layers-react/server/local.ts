import { defineHandler } from "hamur/server"

;(globalThis as { __hamurDoorRan?: boolean }).__hamurDoorRan = true

export const getLocal = defineHandler({ method: "GET", handler: () => "local from the app" })
export const same = defineHandler({ method: "GET", handler: () => "same from the app" })
export const notExported = defineHandler({ method: "GET", handler: () => "NOT_EXPORTED_DEFINITION" })
