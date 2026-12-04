import { clearError, createError, isHamurError, showError } from "hamur/app"

export function load(id: string) {
  if (!id) throw createError({ status: 400, message: "id is required", data: { field: "id" } })
}

export function describe(error: unknown) {
  return isHamurError(error) ? `${error.status} ${error.message}` : "unexpected error"
}

export const fail = () => showError(createError({ status: 503, message: "Down for maintenance", fatal: true }))
export const retry = () => clearError({ redirect: "/" })
