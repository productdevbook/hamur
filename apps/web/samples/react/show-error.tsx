import { createError, showError } from "hamur/app"

export default function Delete() {
  const remove = async () => {
    const response = await fetch("/api/account", { method: "DELETE" })
    if (!response.ok) showError(createError({ status: response.status, message: "Could not delete the account" }))
  }
  return (
    <button type="button" onClick={() => void remove()}>
      Delete account
    </button>
  )
}
