/** Calendar days in the user's time zone. Days are "YYYY-MM-DD" strings. */

export const validTimeZone = (zone: string | undefined) => {
  if (!zone) return 'UTC'
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return zone
  } catch {
    return 'UTC'
  }
}

/** en-CA formats dates as YYYY-MM-DD. */
export const localDay = (at: Date, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)

export const previousDay = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10)

/** Consecutive active days ending today, or yesterday if today has no activity yet. */
export const streakFrom = (activeDays: Iterable<string>, today: string) => {
  const active = new Set(activeDays)
  let day = active.has(today) ? today : previousDay(today)
  let streak = 0
  while (active.has(day)) {
    streak += 1
    day = previousDay(day)
  }
  return streak
}
