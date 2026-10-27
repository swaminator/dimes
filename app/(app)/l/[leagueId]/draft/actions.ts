"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  buyNow,
  cancelOrder,
  createDraft,
  DraftActionError,
  type DraftError,
  placeOrder,
  rescheduleDraft,
  type ScheduleKind,
} from "@/lib/draft";

export type DraftActionResult = { error?: string; message?: string };

const MESSAGES: Record<DraftError, string> = {
  not_commissioner: "Only the commissioner can do that.",
  not_member: "You're not in this league.",
  draft_exists: "This league already has a draft in progress.",
  not_enough_players: "Not enough NBA stats yet to build a player pool. Run the stats ingest.",
  no_draft: "That draft doesn't exist.",
  closed: "That isn't open right now.",
  taken: "Someone already claimed that player.",
  roster_full: "Your roster is full.",
  too_expensive: "You can't afford that and still keep $1 for each empty slot.",
  bad_price: "Enter a whole-dollar price within your budget.",
  bad_schedule:
    "Check the schedule: prices must start in the future, after the pool is revealed, and run 10 minutes to 10 hours.",
  already_started: "Prices have already started falling, so the schedule can't change.",
};

/** The custom schedule as the browser sends it: ISO times and whole minutes. */
export type ScheduleInput = {
  revealAt: string;
  tickerStartAt: string;
  tickerMinutes: number;
  scrambleMinutes: number;
};

const scheduleInput = z.object({
  revealAt: z.iso.datetime({ offset: true }),
  tickerStartAt: z.iso.datetime({ offset: true }),
  tickerMinutes: z.number().int(),
  scrambleMinutes: z.number().int(),
});

function parseSchedule(input: unknown) {
  const parsed = scheduleInput.safeParse(input);
  if (!parsed.success) throw new DraftActionError("bad_schedule");
  return {
    ...parsed.data,
    revealAt: new Date(parsed.data.revealAt),
    tickerStartAt: new Date(parsed.data.tickerStartAt),
  };
}

const uuid = z.uuid();

async function run(leagueId: string, fn: (userId: string) => Promise<string | void>): Promise<DraftActionResult> {
  const user = await requireUser(`/l/${leagueId}/draft`);
  if (!uuid.safeParse(leagueId).success) return { error: "League not found." };
  try {
    const message = await fn(user.id);
    revalidatePath(`/l/${leagueId}/draft`);
    return message ? { message } : {};
  } catch (err) {
    if (err instanceof DraftActionError) return { error: MESSAGES[err.code] };
    throw err;
  }
}

export async function startDraftAction(leagueId: string, kind: ScheduleKind, custom?: ScheduleInput) {
  return run(leagueId, async (userId) => {
    if (kind === "custom") {
      await createDraft({ leagueId, userId, kind, custom: parseSchedule(custom) });
    } else {
      await createDraft({ leagueId, userId, kind: kind === "demo" ? "demo" : "official" });
    }
  });
}

export async function rescheduleAction(leagueId: string, cycleId: string, custom: ScheduleInput) {
  return run(leagueId, async (userId) => {
    if (!uuid.safeParse(cycleId).success) throw new DraftActionError("no_draft");
    await rescheduleDraft({ userId, cycleId, custom: parseSchedule(custom) });
    return "Schedule updated.";
  });
}

export async function placeOrderAction(leagueId: string, cycleId: string, playerId: number, maxPrice: number) {
  return run(leagueId, async (userId) => {
    if (!uuid.safeParse(cycleId).success) throw new DraftActionError("no_draft");
    const { filledAt } = await placeOrder({ userId, cycleId, playerId, maxPrice });
    return filledAt != null ? `Price was already under your max: claimed for $${filledAt}!` : `Order set: $${maxPrice} or less.`;
  });
}

export async function cancelOrderAction(leagueId: string, cycleId: string, playerId: number) {
  return run(leagueId, async (userId) => {
    if (!uuid.safeParse(cycleId).success) throw new DraftActionError("no_draft");
    await cancelOrder({ userId, cycleId, playerId });
  });
}

export async function buyNowAction(leagueId: string, cycleId: string, playerId: number) {
  return run(leagueId, async (userId) => {
    if (!uuid.safeParse(cycleId).success) throw new DraftActionError("no_draft");
    const price = await buyNow({ userId, cycleId, playerId });
    return `Claimed for $${price}!`;
  });
}
