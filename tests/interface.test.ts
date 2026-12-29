import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { gameById, gamesOf, LIVE } from '../shared/games'
import { missionGames } from '../src/jeeverse/core/save'
import RichText from '../src/components/RichText'
import { progressOf } from '../src/lib/progress'

const html = (text: string) => renderToStaticMarkup(createElement(RichText, { text }))

describe('answers of the AI helper', () => {
  it('never become markup', () => {
    const out = html('Hello <img src=x onerror=alert(1)> **<script>x</script>** `<b>`')
    expect(out).not.toMatch(/<img|<script|<b>/)
    expect(out).toContain('&lt;img')
  })
  it('show lists, code and formulas', () => {
    expect(html('1. one\n2. two')).toContain('<ol start="1"><li class="whitespace-pre-line">one</li>')
    expect(html('```py\na = 1\n```')).toContain('<pre><code>a = 1</code></pre>')
    expect(html('$$v^{2} = u_0 + \\frac{1}{2}at$$')).toContain('v<sup>2</sup> = u<sub>0</sub> + 1/2at')
    expect(html('*Range*: 2 * 3 * 4\n\n---\n\nend')).toContain('<em>Range</em>: 2 * 3 * 4</p><hr/><p')
    expect(html('| a | b |\n|---|:-:|\n| 1 | **2** |')).toContain('<td>1</td><td><strong>2</strong></td>')
    // Formulas as the real AI service wrote them.
    expect(html('$\\beta = \\frac{6\\times10^{-7}\\ m\\times 1\\ m}{5\\times10^{-4}\\ m}$')).toContain('β = (6×10<sup>-7</sup> m× 1 m)/(5×10<sup>-4</sup> m)')
    expect(html('$d = 0.5\\,\\text{mm}$ and $\\sqrt{\\frac{2h}{g}}$')).toMatch(/d = 0\.5 mm.*√\(2h\/g\)/)
    expect(html('$\\ce{2H2 + O2 -> 2H2O}$')).toContain('2H<sub>2</sub> + O<sub>2</sub> → 2H<sub>2</sub>O')
    expect(html('a file_name stays')).toContain('file_name')
  })
  it('ends for unfinished input', () => {
    for (const text of ['$$', '\\[ x', '- ', '1.', '#', '```', '**a', '$$a\nb', '1. a\n- b\n2. c', '| a |', '| a |\n|--|', '--', '*', '***', '']) expect(html(text)).toContain('class="rich"')
  })
})

describe('progress of a topic', () => {
  const topic = 'optics.reflection-and-mirrors', levels = gameById.get('mirror')!.levels, solved = (n: number) => [{ game: 'mirror', levels: Object.fromEntries(levels.slice(0, n).map((l) => [l.id, { best: 90, solved: true, plays: 1 }])) }] as never
  it('comes only from solved levels', () => {
    expect(progressOf([])(topic)).toMatchObject({ solved: 0, levels: levels.length, status: 'new', next: levels[0].difficulty, to: '/play/mirror' })
    expect(progressOf(solved(2))(topic)).toMatchObject({ solved: 2, status: 'started', next: levels[2].difficulty, to: `/play/mirror?level=${levels[2].id}` })
  })
  it('needs the finished topic for the last step', () => {
    expect(progressOf(solved(levels.length))(topic)).toMatchObject({ status: 'started', next: null })
    expect(progressOf(solved(levels.length), { topics: [topic], hidden: [], units: [], games: [] } as never)(topic).status).toBe('finished')
  })
  it('does not offer a hidden game', () => expect(progressOf([], { topics: [], hidden: ['mirror'], units: [], games: [] } as never)(topic)).toMatchObject({ game: null, to: `/topic/${topic}` }))
  it('counts medals of the driving, river and laboratory games as solved levels', () => {
    const run = (mission: 'vr1' | 'vr4', score: number) => ({ id: `run-${mission}-${score}`, mission, score, time: 30, day: '2026-12-29', at: '2026-12-29T10:00:00.000Z' })
    expect(progressOf(missionGames({ runs: [run('vr1', 40), run('vr1', 88), run('vr4', 30)], solved: [] }))('kinematics.motion-in-a-straight-line')).toMatchObject({ levels: 2, solved: 1, open: true, to: '/play/velocity' })
  })
  it('lists every game in a chapter, with one kind of address', () => {
    expect(gamesOf('laws.newton-s-laws-and-momentum').map((g) => g.id)).toEqual(['dock', 'dropzone'])
    for (const g of Object.values(LIVE)) expect(g.to).toBe(`/play/${g.id}`)
  })
})
