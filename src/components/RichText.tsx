/** Shows the text of an AI answer: paragraphs, lists, bold, code and simple formulas. It only ever builds React elements, so nothing in an answer can become markup. */
import { Fragment, type ReactNode } from 'react'

const SIGNS: Record<string, string> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', varphi: 'φ', Phi: 'Φ', psi: 'ψ', omega: 'ω', Omega: 'Ω', times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', approx: '≈', propto: '∝', infty: '∞', to: '→', rightarrow: '→', Rightarrow: '⇒', leftrightarrow: '↔', rightleftharpoons: '⇌', int: '∫', sum: 'Σ', partial: '∂', nabla: '∇', degree: '°', circ: '°', perp: '⊥', parallel: '∥', angle: '∠', in: '∈', ldots: '…', quad: '  ', prime: '′', gg: '≫', ll: '≪', equiv: '≡', eta: 'η', kappa: 'κ', chi: 'χ', xi: 'ξ', Gamma: 'Γ', Lambda: 'Λ', oint: '∮', cup: '∪', cap: '∩', subset: '⊂', therefore: '∴', hbar: 'ħ' }
/** What stands between braces, with one more pair of braces allowed inside, as in \frac{6×10^{-7}}{5}. */
const ARG = String.raw`\{((?:[^{}]|\{[^{}]*\})*)\}`
const CHEM = new RegExp(String.raw`\\ce${ARG}`, 'g'), WORDS = new RegExp(String.raw`\\(?:text|textbf|mathrm|mathbf|mathit|vec|hat|bar|operatorname|boxed)${ARG}`, 'g'), FRACTION = new RegExp(String.raw`\\[dt]?frac\s*${ARG}\s*${ARG}`, 'g'), ROOT = new RegExp(String.raw`\\sqrt\s*${ARG}`, 'g')
const whole = (x: string) => (/^[\w.°α-ωΑ-Ω²³]+$/.test(x.trim()) ? x.trim() : `(${x.trim()})`)
const plainTex = (s: string) => {
  let t = s.replace(/\\(left|right|displaystyle|!)/g, '').replace(/\\[ ,;:]/g, ' ').replace(/\\([%&#$])/g, '$1').replace(CHEM, (_, x: string) => x.replace(/([A-Za-z)\]])(\d+)/g, '$1_{$2}').replace(/<=>/g, '⇌').replace(/->/g, '→'))
  for (let k = 0; k < 4; k++) t = t.replace(WORDS, '$1').replace(FRACTION, (_, a: string, b: string) => `${whole(a)}/${whole(b)}`).replace(ROOT, '√($1)')
  return t.replace(/\\([A-Za-z]+)/g, (_, w: string) => SIGNS[w] ?? w)
}
/** Raised and lowered parts. A lowered part is only read inside formulas, because an underscore in text is just an underscore. */
const raised = (s: string, formula: boolean): ReactNode[] => s.split(formula ? /(\^\{[^}]*\}|\^-?\w+|_\{[^}]*\}|_\w)/ : /(\^\{[^}]*\}|\^\(?-?\w+\)?)/).map((x, i) => (i % 2 ? (x[0] === '^' ? <sup key={i}>{x.slice(1).replace(/^[{(]|[})]$/g, '')}</sup> : <sub key={i}>{x.slice(1).replace(/^\{|\}$/g, '')}</sub>) : <Fragment key={i}>{x}</Fragment>))
const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|(?<![\w*])\*[^\s*](?:[^*\n]*[^\s*])?\*(?![\w*])|`[^`]+`|\\\(.+?\\\)|\$[^$\n]+\$)/).map((x, i) => {
  if (i % 2 === 0) return <Fragment key={i}>{raised(x, false)}</Fragment>
  if (x.startsWith('**')) return <strong key={i}>{raised(x.slice(2, -2), false)}</strong>
  if (x[0] === '*') return <em key={i}>{raised(x.slice(1, -1), false)}</em>
  if (x[0] === '`') return <code key={i}>{x.slice(1, -1)}</code>
  return <span key={i} className="font-semibold">{raised(plainTex(x.replace(/^(\\\(|\$)|(\\\)|\$)$/g, '')), true)}</span>
})

const ROW = /^\s*\|.*\|\s*$/, LINE = /^\s*\|[\s:|-]+\|\s*$/
const BULLET = /^\s*[-*•]\s+/, NUMBER = /^\s*\d+[.)]\s+/
const blocks = (text: string) => {
  const out: ReactNode[] = [], lines = text.split('\n')
  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim(), kind = BULLET.test(lines[i]) ? BULLET : NUMBER.test(lines[i]) ? NUMBER : null
    if (!line) { i++; continue }
    const formula = line.match(/^(?:\$\$|\\\[)(.*?)(?:\$\$|\\\])?$/)
    if (formula) { let body = formula[1]; if (!/(\$\$|\\\])$/.test(line.slice(2))) { i++; while (i < lines.length && !/(\$\$|\\\])\s*$/.test(lines[i])) body += ` ${lines[i++]}`; body += ` ${(lines[i] ?? '').replace(/(\$\$|\\\])\s*$/, '')}` } i++; out.push(<p key={i} className="formula">{raised(plainTex(body.trim()), true)}</p>); continue }
    if (/^([-*_])\1{2,}$/.test(line)) { out.push(<hr key={i} />); i++; continue }
    if (ROW.test(line) && LINE.test(lines[i + 1] ?? '')) { const cells = (r: string) => r.trim().slice(1, -1).split('|').map((c) => inline(c.trim())), head = cells(line), rows: ReactNode[][] = []; i += 2; while (i < lines.length && ROW.test(lines[i])) rows.push(cells(lines[i++])); out.push(<div key={i} className="scroll-x" tabIndex={0} role="region" aria-label="Table"><table className="plain"><thead><tr>{head.map((c, k) => <th key={k}>{c}</th>)}</tr></thead><tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, n) => <td key={n}>{c}</td>)}</tr>)}</tbody></table></div>); continue }
    if (/^#{1,4}\s/.test(line)) { out.push(<h3 key={i}>{inline(line.replace(/^#+\s/, ''))}</h3>); i++; continue }
    if (kind) { const items: string[] = [], first = Number(line.match(/^\d+/)?.[0] ?? 1); while (i < lines.length && lines[i].trim()) { if (kind.test(lines[i])) items.push(lines[i].replace(kind, '')); else if (/^\s*[-*•\d]/.test(lines[i]) && (BULLET.test(lines[i]) || NUMBER.test(lines[i]))) break; else items[items.length - 1] += `\n${lines[i].trim()}`; i++ } const rows = items.map((x, k) => <li key={k} className="whitespace-pre-line">{inline(x)}</li>); out.push(kind === NUMBER ? <ol key={i} start={first}>{rows}</ol> : <ul key={i}>{rows}</ul>); continue }
    const part: string[] = []; while (i < lines.length && lines[i].trim() && !BULLET.test(lines[i]) && !NUMBER.test(lines[i]) && !/^\s*(#{1,4}\s|\$\$|\\\[)/.test(lines[i]) && !/^\s*([-*_])\1{2,}\s*$/.test(lines[i]) && !(ROW.test(lines[i]) && LINE.test(lines[i + 1] ?? ''))) part.push(lines[i++].trim())
    if (part.length) out.push(<p key={`p${i}`} className="whitespace-pre-line">{inline(part.join('\n'))}</p>); else i++
  }
  return out
}
export default function RichText({ text }: { text: string }) {
  return <div className="rich">{text.split(/```\w*\n?/).map((part, i) => (i % 2 ? <pre key={i}><code>{part.trimEnd()}</code></pre> : <Fragment key={i}>{blocks(part)}</Fragment>))}</div>
}
