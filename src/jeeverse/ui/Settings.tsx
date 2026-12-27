import { detectTier, settings, type Settings } from '../core/settings'
import { useStore } from '../core/store'

export function SettingsPanel({ compact }: { compact?: boolean }) {
  const s = useStore(settings)
  const set = (part: Partial<Settings>) => settings.set((now) => ({ ...now, ...part }))
  const slide = (label: string, key: 'music' | 'sfx' | 'steering', min = 0, max = 1) => <label style={{ display: 'grid', textAlign: 'left' }}>{label}<input type="range" min={min} max={max} step={0.05} value={s[key]} onChange={(e) => set({ [key]: +e.target.value })} /></label>
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      {slide('Music', 'music')}{slide('Sound effects', 'sfx')}{!compact && slide('Steering strength', 'steering', 0.5, 1)}
      {!compact && <div role="group" aria-label="Graphics"><p style={{ marginBottom: 6 }}>Graphics</p><div className="given">{(['auto', 'low', 'medium', 'high'] as const).map((q) => <button key={q} type="button" className={s.quality === q ? 'go' : 'alt'} aria-pressed={s.quality === q} onClick={() => set({ quality: q })}>{q === 'auto' ? `Auto (${detectTier()})` : q[0].toUpperCase() + q.slice(1)}</button>)}</div><p className="dim" style={{ marginTop: 6 }}>Low turns off shadows and draws fewer pixels. High adds bloom, motion blur and finer reflections. The next scene uses your choice.</p></div>}
    </div>
  )
}
