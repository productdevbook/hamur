import { defineServer } from "hamur/server";
import powered from "./middleware/1.powered.ts";

export { getApiLocal } from "./api/local.get.ts";
export { getApiMovies } from "./api/movies.get.ts";
export { apiUser } from "./api/user.ts";

export default defineServer({ middleware: [powered] });
