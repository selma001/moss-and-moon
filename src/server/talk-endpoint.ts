import { talkRequestSchema } from "@/game/conversation/request";
import { answerFor, type Client, isTalkOn } from "./creature-talk";
import type { Limits } from "./limits";

const MAX_BODY = 8_000;

export interface TalkEndpoint {
  env: Record<string, string | undefined>;
  limits: Limits;
  /** Called at the first question, and never while conversations are switched off. */
  client: () => Client;
  now?: () => number;
}

const refuse = (status: number) => Response.json({ reply: null }, { status });

/** Answers one question from the game. It reads a request and returns a line of text, and touches nothing else. */
export async function answerTalk(request: Request, { env, limits, client, now = Date.now }: TalkEndpoint): Promise<Response> {
  if (!isTalkOn(env)) return refuse(404);
  const { headers } = request;
  // Browsers set this themselves, so other websites cannot spend our questions through a visitor.
  if (headers.get("sec-fetch-site") !== "same-origin") return refuse(403);
  if (!headers.get("content-type")?.startsWith("application/json")) return refuse(415);
  const length = Number(headers.get("content-length") ?? NaN);
  if (!(length > 0 && length <= MAX_BODY)) return refuse(413);
  const parsed = talkRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(400);
  if (!limits.allow(headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "somebody", now())) return refuse(429);
  return Response.json({ reply: await answerFor(client(), parsed.data, request.signal) });
}
