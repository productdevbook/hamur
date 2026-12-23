export default defineEventHandler((event) => {
  setResponseHeader(event, "x-powered-by", "movies");
});
