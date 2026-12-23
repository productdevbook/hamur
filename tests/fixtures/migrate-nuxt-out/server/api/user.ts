import { defineHandler, getQuery } from "hamur/server";

export const apiUser = defineHandler({ route: "/api/user", method: "*", raw: true, handler: (_, { event }) => ({ name: getQuery(event).name }) });
