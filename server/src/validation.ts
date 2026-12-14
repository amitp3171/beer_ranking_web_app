import { z } from 'zod';
import { scoreToTenths } from './views.js';

/** NFC-normalize, strip control chars, collapse whitespace, trim. */
const cleanText = (s: string) =>
  s
    .normalize('NFC')
    .replace(/\p{Cc}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

export const nicknameSchema = z.string().transform(cleanText).pipe(z.string().min(1).max(24));
export const beerNameSchema = z.string().transform(cleanText).pipe(z.string().min(1).max(60));
export const hostModeSchema = z.enum(['knows', 'blind']);

export const createGameSchema = z.object({
  hostNickname: nicknameSchema,
  hostMode: hostModeSchema.default('knows'),
  hostRates: z.boolean().default(false),
});

export const joinSchema = z.object({ nickname: nicknameSchema });

export const settingsSchema = z
  .object({ hostMode: hostModeSchema.optional(), hostRates: z.boolean().optional() })
  .refine((v) => v.hostMode !== undefined || v.hostRates !== undefined);

export const beerNameBodySchema = z.object({ name: beerNameSchema });

/** 0.0..5.0 in steps of 0.1; output is integer tenths. */
export const gradeSchema = z.object({
  score: z
    .number()
    .min(0)
    .max(5)
    .transform((n, ctx) => {
      const tenths = scoreToTenths(n);
      if (tenths === null) {
        ctx.addIssue({ code: 'custom', message: 'score must be a multiple of 0.1' });
        return z.NEVER;
      }
      return tenths;
    }),
});

export const beerNumberParam = z.coerce.number().int().min(1).max(30);
export const uuidParam = z.uuid();
