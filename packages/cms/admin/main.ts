import "@hamur/ui-web/button"
import "@hamur/ui-web/checkbox"
import "@hamur/ui-web/input"
import "@hamur/ui-web/switch"
import "./admin.css"
import { mountAdmin } from "./app.ts"
import { mountInvite } from "./invite.ts"
import { mountSignup } from "./signup.ts"
import type { AdminState, InviteState, SignupState } from "../src/server/admin/shell.ts"

const state = JSON.parse(document.getElementById("hamur-cms-admin")!.textContent!) as
  AdminState | InviteState | SignupState
if ("invite" in state) mountInvite(document, state, (input, init) => fetch(input, init))
else if ("signup" in state) mountSignup(document, state, (input, init) => fetch(input, init))
else mountAdmin(document, state, (input, init) => fetch(input, init))
