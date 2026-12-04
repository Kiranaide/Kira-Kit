import { z } from "zod";

const fixtureRowsSchema = z.array(
  z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
);

export const fixtureProjectionSchema = z.object({ rows: fixtureRowsSchema });

export const fixturePageSchema = z.object({
  rows: fixtureRowsSchema,
  total: z.int().nonnegative(),
});
