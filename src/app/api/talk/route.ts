import { type Client, createClient, isTalkOn } from "@/server/creature-talk";
import { createLimits } from "@/server/limits";
import { answerTalk } from "@/server/talk-endpoint";

// The switch is read when the server runs, not when it is built.
export const dynamic = "force-dynamic";

const limits = createLimits({ perMinute: 10, perDay: Number(process.env.CREATURE_TALK_DAILY_LIMIT) || 300 });
let client: Client | undefined;

/** Whether creatures can answer the player's own words. */
export const GET = () => Response.json({ isOn: isTalkOn(process.env) });

export const POST = (request: Request) => answerTalk(request, { env: process.env, limits, client: () => (client ??= createClient()) });
