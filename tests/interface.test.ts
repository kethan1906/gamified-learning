import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { gameById } from '../shared/games'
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
})
