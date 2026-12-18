/// <reference path="../env.d.ts" />
import { login } from "#hamur/cms/admin"
import { adminPath, baseURL, buildAssetsDir } from "#hamur/cms/tenancy"
import { definePlugin } from "hamur/server"
import { createDeploymentGate } from "./deployment.ts"

/** Added to a build with `cms.admin.deployment: "separate"`. */
export const deploymentGate = definePlugin(({ hooks }) => {
  hooks.hook("request", createDeploymentGate({ baseURL, adminPath, login, buildAssetsDir }))
})
