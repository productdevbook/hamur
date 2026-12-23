import { listMovies } from "../utils/movies.ts";
import { defineHandler } from "hamur/server";

export const getApiLocal = defineHandler({ route: "/api/local", method: "GET", raw: true, handler: () => listMovies() });
