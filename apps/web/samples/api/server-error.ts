import { HamurError, createError, defineHandler, isHamurError } from "hamur/server"
import type { CreateErrorOptions } from "hamur/server"

const options: CreateErrorOptions = { status: 404, message: "No such project", data: { id: 7 } }

export const getProject = defineHandler({
  route: "/api/projects/:id",
  method: "GET",
  raw: true,
  handler() {
    try {
      throw createError(options)
    } catch (error) {
      if (isHamurError(error) && error instanceof HamurError) return { status: error.status, data: error.data }
      throw error
    }
  },
})
