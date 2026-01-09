import { z } from "zod";

export const DecisionRequestSchema = z.object({
  text: z.string().min(1),
  context: z.object({
    state: z.string().optional(),
    category: z.string().optional(),
  }),
});

export const ParseClassifySchema = z.object({
  decision_type: z.enum(["BILLS", "DAILY_SPEND", "TIME_WORK", "UNCLEAR"]),
  confidence: z.number().min(0).max(1),
  key_info: z
    .object({
      deadline: z.string().optional(),
      money: z.string().optional(),
      must_do: z.string().optional(),
      optional: z.string().optional(),
      unknowns: z.string().optional(),
    })
    .optional(),
});

export const DecisionResponseSchema = z.object({
  cards: z
    .array(
      z.object({
        title: z.string(),
        content: z.string().optional(),
        items: z.array(z.string()).optional(),
      })
    )
    .min(1),
});

export type DecisionResponse = z.infer<typeof DecisionResponseSchema>;
