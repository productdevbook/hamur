import { defineMiddleware, setHeader } from "hamur/server";

export default defineMiddleware(({ event }) => {
  setHeader(event, "x-powered-by", "movies");
});
