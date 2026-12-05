import { defineEventHandler, getQuery } from "nuxt/server";

export default defineEventHandler((event) => ({ name: getQuery(event).name }));
