/** Request helpers shared by the routes. */
import type { NextFunction, Request, Response } from 'express'
import { ZodError, type ZodType } from 'zod'

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

/** Parse input with a schema; the first problem becomes a 400 response. */
export const parse = <T>(schema: ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value ?? {})
  if (!result.success) throw new HttpError(400, result.error.issues[0].message)
  return result.data
}

export const numericId = (value: string | string[] | undefined) => {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, 'Not found.')
  return id
}

/** Failures since the server started, for the admin page. Only the address is kept, never what was sent. */
export const problems: { count: number; last: string | null } = { count: 0, last: null }

// Express recognises error middleware by its four parameters.
export const errorHandler = (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  void _next
  if (error instanceof HttpError) return void res.status(error.status).json({ error: error.message })
  if (error instanceof ZodError) return void res.status(400).json({ error: error.issues[0].message })
  // Body-parser errors (malformed JSON, body too large) carry a 4xx status.
  const status = (error as { status?: number }).status
  if (status && status < 500) return void res.status(status).json({ error: 'The request could not be read.' })
  problems.count += 1; problems.last = `${_req.method} ${_req.path}, ${new Date().toISOString()}`
  console.error(`Failed: ${_req.method} ${_req.path}`, error)
  res.status(500).json({ error: 'Something went wrong on the server.' })
}
