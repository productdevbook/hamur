import type { TaskEndpoint } from "../../server/task-endpoint.ts"
import { stripBase } from "../../shared/url.ts"
import type { PlanContext, PlanFacts } from "./plan.ts"

export interface DevTaskContext {
  devTasks: boolean
  taskEndpoint: TaskEndpoint
  baseURL: string
}

export function buildDevTaskContext({ devTasks, taskEndpoint, baseURL }: PlanFacts): DevTaskContext {
  return { devTasks, taskEndpoint, baseURL }
}

export async function devTaskStep(context: DevTaskContext, ctx: PlanContext): Promise<Response | undefined> {
  const { event, url, pass } = ctx
  const { devTasks, taskEndpoint, baseURL } = context
  // `hamur task run` reaches the dev endpoints, so no app middleware, hook or origin rule may refuse them.
  const devTask = devTasks && !pass ? taskEndpoint(event, stripBase(url.pathname, baseURL) ?? "") : undefined
  if (devTask) {
    ctx.api = true
    return await devTask
  }
  return undefined
}
