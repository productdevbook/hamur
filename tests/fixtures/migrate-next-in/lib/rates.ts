import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";

export async function rates(): Promise<unknown> {
  "use cache";
  cacheLife("hours");
  cacheTag("rates");
  const answer = await fetch(process.env.RATES_URL!);
  return answer.json();
}

export async function now(): Promise<number> {
  await connection();
  return Date.now();
}
