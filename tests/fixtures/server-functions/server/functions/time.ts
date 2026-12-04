import { defineHandler } from "hamur/server"

const EPOCH = Date.parse("2026-01-01T00:00:00.000Z") + "TIME_HANDLER_MARK".length

export const getTime = defineHandler({ handler: () => new Date(EPOCH) })
