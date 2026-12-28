import * as THREE from 'three'
import { transcribe, translate, type Gene } from '../../../shared/games/life'
import { play } from '../../jeeverse/core/audio'
import { BAD, clear, GOOD, mat, tube, vec, type SceneMaker } from '../diorama'

const COLOR: Record<string, string> = { A: '#ffcf4d', T: '#ff7d6b', U: '#ff9ed2', G: '#5fc98f', C: '#6fb3ff', '?': '#7c8794' }, STEP = 1.45
export const readerScene: SceneMaker<Gene> = (d, data) => {
  const rna = transcribe(data.template), n = rna.length, X = (i: number) => (i - (n - 1) / 2) * STEP, two = data.ask === 'mutation', soft = { roughness: 0.5 }
  d.mesh(new THREE.CapsuleGeometry(2.7, n * STEP + 2.5, 20, 48).rotateZ(Math.PI / 2).scale(1, 0.08, 1), mat(d.tone(0.13)), [0, -3.1, 0])
  const strand = (y: number, z: number, color: string) => d.add(tube(Array.from({ length: 14 }, (_, i) => { const x = (i / 13 - 0.5) * (n * STEP + 4); return vec(x, y + Math.sin(i * 0.9) * 0.1, z) }), 0.17, mat(color, soft)))
  const base = (letter: string, x: number, y: number, down: boolean, z = 0) => { const g = d.add(new THREE.Group(), [x, y, z]), m = mat(COLOR[letter], soft); d.mesh(new THREE.BoxGeometry(0.62, 0.95, 0.5), m, [0, down ? -0.45 : 0.45, 0], g); const l = d.label(letter, 0.52, [0, down ? -0.45 : 0.45, 0.45], { parent: g, color: 'rgba(0,0,0,0)', ink: '#17191c' }); return { g, m, l } }
  const top = 2.6; strand(top, 0, '#d8c7ff'); [...data.template].forEach((b, i) => base(b, X(i), top, true))
  if (!two) { strand(top + 2.3, -0.8, '#b79cf0'); [...data.template].forEach((b, i) => base({ A: 'T', T: 'A', G: 'C', C: 'G' }[b]!, X(i), top + 2.3, true, -0.8)) } else { strand(-0.2, 0, '#ffb59e'); [...data.changed].forEach((b, i) => { const k = base(b, X(i), -0.2, true); if (b !== data.template[i]) d.mesh(new THREE.TorusGeometry(0.62, 0.06, 10, 36), mat(BAD), [0, -0.45, 0.3], k.g) }); d.label('before', 0.45, [X(0) - 2.4, top, 0.3]); d.label('after', 0.45, [X(0) - 2.4, -0.2, 0.3]) }
  if (!two) d.label(data.coding ? 'coding strand above' : 'template strand', 0.42, [0, top + (data.coding ? 3.1 : 0.6), 0.3])
  const copy = two ? [] : [...rna].map((b, i) => base(data.ask === 'acid' ? b : '?', X(i), 0.1, false)); if (!two) strand(0.05, 0, '#8fe3c4')
  const acids = two ? [] : rna.match(/.../g)!.map((_, i) => { const m = mat('#7c8794', soft), x = X(i * 3 + 1), ball = d.mesh(new THREE.SphereGeometry(0.72, 32, 24), m, [x, -1.7, 0]), l = d.label('?', 0.55, [x, -1.7, 0.9]); ball.visible = data.ask !== 'mrna'; l.show(data.ask !== 'mrna'); return { m, ball, l } })
  const results = two ? [top - 0.45, -0.65].map((y) => d.label('?', 0.6, [X(n - 1) + 2.2, y, 0.3])) : []
  const enzyme = d.mesh(new THREE.SphereGeometry(1.7, 40, 28).scale(1.05, 1.15, 0.9), clear('#ff9d6b', 0.4), [X(0) - 3.2, 1.4, 0]); enzyme.castShadow = false
  const B = ['A', 'U', 'G', 'C']
  const read = (move: number[]) => ({ bases: data.ask === 'mrna' || data.ask === 'both' ? move.slice(0, n) : [], acids: data.ask === 'acid' ? move : data.ask === 'both' ? move.slice(n) : [] })
  d.look({ target: [0, two ? 1 : 0.9, 0], yaw: 0.12, pitch: 0.1, dist: Math.max(15, n * 1.9 + 6), span: 9 })
  return {
    preview(move) {
      const r = read(move); r.bases.forEach((b, i) => { const s = b < 0 ? '?' : B[b]; copy[i].l.set(s); copy[i].m.color.set(COLOR[s]) }); r.acids.forEach((a, i) => { acids[i].l.set(a < 0 ? '?' : data.options[a]); acids[i].m.color.set(a < 0 ? '#7c8794' : new THREE.Color().setHSL((a * 0.17) % 1, 0.55, 0.62)) })
      if (two) results.forEach((l, i) => l.set(move[i] < 0 ? '?' : data.options[move[i]])); enzyme.position.x = X(0) - 3.2; enzyme.visible = true
    },
    async run(move, verdict) {
      const r = read(move), codons = rna.match(/.../g)!; play('gate')
      for (let i = 0; i < n; i++) {
        const from = enzyme.position.x, to = X(i); await d.play(0.3, (t) => { enzyme.position.x = from + (to - from) * t })
        if (r.bases.length) { const ok = B[r.bases[i]] === rna[i]; play(ok ? 'good' : 'bad'); const g = copy[i].g; void d.play(0.3, (t) => g.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.25)); if (!ok) copy[i].m.color.set(BAD) } else play('tap')
        if (i % 3 === 2 && r.acids.length) { const k = (i - 2) / 3, ok = data.options[r.acids[k]] === translate(codons[k]); acids[k].m.color.set(ok ? GOOD : BAD); play(ok ? 'good' : 'bad') }
      }
      await d.play(0.4, (t) => { enzyme.position.x = X(n - 1) + t * 3 }); enzyme.visible = false; play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.4)
    },
  }
}
