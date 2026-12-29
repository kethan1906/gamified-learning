import { z } from 'zod'

const password = z.string().min(8, 'Use at least 8 characters.').max(200)
const matching = { message: 'The passwords do not match.', path: ['confirm'] }

export const loginSchema = z.object({ email: z.email('Enter a valid email address.'), password: z.string().min(1, 'Enter your password.') })
export const emailSchema = z.object({ email: z.email('Enter a valid email address.') })
export const resetSchema = z.object({ next: password, confirm: z.string() }).refine((v) => v.next === v.confirm, matching)
export const nameSchema = z.object({ name: z.string().trim().min(2, 'Use at least 2 characters.').max(40, 'Use at most 40 characters.') })
export const registerSchema = nameSchema.extend({ email: z.email('Enter a valid email address.'), password, confirm: z.string(), exam: z.enum(['jee', 'neet']), role: z.enum(['student', 'teacher']) })
  .refine((v) => v.password === v.confirm, matching)
export const passwordSchema = z.object({ current: z.string().min(1, 'Enter your current password.'), next: password, confirm: z.string() })
  .refine((v) => v.next === v.confirm, matching)
