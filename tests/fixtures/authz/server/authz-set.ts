import { defineHandler } from "hamur/server"
import set from "#hamur/authz/policies"

export const authzSet = defineHandler({
  route: "/api/authz",
  method: "GET",
  handler: () => ({
    ids: set.policies.map((entry: { id: string }) => entry.id),
    index: set.index,
    groups: set.actions.stack.groups,
  }),
})
