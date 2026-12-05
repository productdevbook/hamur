import { redirect } from "hamur/app";

export function requireUser(user: string | undefined): string {
  if (!user) throw redirect("/about");
  return user;
}
