/// <reference path="../env.d.ts" />
import store from "#hamur/content/store"
import { definePlugin } from "hamur/server"
import { setServerStore } from "../runtime/server-store.ts"

export const installStore = definePlugin(() => setServerStore(store))
