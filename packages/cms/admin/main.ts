import "@hamur/ui-web/button"
import "@hamur/ui-web/checkbox"
import "@hamur/ui-web/input"
import "@hamur/ui-web/switch"
import "./admin.css"
import { mountAdmin } from "./app.ts"
import { mountInvite } from "./invite.ts"
import { mountPlatform } from "./platform.ts"
import { mountSetup } from "./setup.ts"
import { mountSignup } from "./signup.ts"
import { mountSites } from "./sites.ts"
import type { ShellState } from "../src/server/admin/shell.ts"

const state = JSON.parse(document.getElementById("hamur-cms-admin")!.textContent!) as ShellState
if ("invite" in state) mountInvite(document, state, (input, init) => fetch(input, init))
else if ("setup" in state) mountSetup(document, state, (input, init) => fetch(input, init))
else if ("signup" in state) mountSignup(document, state, (input, init) => fetch(input, init))
else if ("sites" in state) mountSites(document, state, (input, init) => fetch(input, init))
else if ("platform" in state) mountPlatform(document, state, (input, init) => fetch(input, init))
else mountAdmin(document, state, (input, init) => fetch(input, init))
