export const GET = ({ cookies }) => {
  return Response.json({ user: cookies.get("user")?.value ?? null });
};
