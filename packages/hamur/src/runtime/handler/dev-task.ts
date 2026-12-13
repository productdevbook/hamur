import type { TaskEndpoint } from "../../server/task-endpoint.ts"
import { stripBase } from "../../shared/url.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface DevTaskContext {
  devTasks: boolean
  taskEndpoint: TaskEndpoint
  baseURL: string
}

export function buildDevTaskContext({ devTasks, taskEndpoint, baseURL }: HandlerShared): DevTaskContext {
  return { devTasks, taskEndpoint, baseURL }
}

export async function devTaskStep(
  context: DevTaskContext,
  { event, url, pass, answersApi }: StepInput,
): Promise<Response | undefined> {
  const { devTasks, taskEndpoint, baseURL } = context
  // `hamur task run` reaches the dev endpoints, so no app middleware, hook or origin rule may refuse them.
  const devTask = devTasks && !pass ? taskEndpoint(event, stripBase(url.pathname, baseURL) ?? "") : undefined
  if (devTask) {
    answersApi(true)
    return await devTask
  }
  return undefined
}

export const devTask = /* @__PURE__ */ handlerStep(buildDevTaskContext, devTaskStep)
