import { z } from 'zod';

export const id = z.uuid().transform((v) => v.toLowerCase());
export const label = z
  .string()
  .trim()
  .min(1)
  .max(90)
  .regex(/^[^\p{Cc}]+$/u);
export const code = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .regex(/^[a-zA-Z0-9._/-]+$/)
  .toUpperCase();
