import { z } from "zod";

/** Display names, league names and team names. */
export const nameSchema = z
  .string("Enter a name.")
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(32, "Use 32 characters or fewer.");

/** Monthly buy-in in whole dollars (RULEBOOK §8). */
export const buyInSchema = z.coerce
  .number("Enter a dollar amount.")
  .int("Use a whole-dollar amount.")
  .min(20, "The buy-in is at least $20.")
  .max(500, "The buy-in is at most $500.");

/** A payment link or handle, e.g. venmo.com/u/name or @name. Optional. */
export const paymentInfoSchema = z
  .string()
  .trim()
  .max(100, "Use 100 characters or fewer.")
  .transform((v) => v || null);
