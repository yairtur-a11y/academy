// Evaluates the small formula trees that the converter compiles (compileFormula in build-content.mjs).
// Used by the simulator and by the game tool.

export type Tree =
  | { n: number }
  | { v: string }
  | { f: 'min' | 'max' | 'abs' | 'round' | 'if'; args: Tree[] }
  | { op: string; a: Tree; b?: Tree }

export function evaluate(t: Tree, env: Record<string, number>): number {
  if ('n' in t) return t.n
  if ('v' in t) return env[t.v]
  if ('f' in t) {
    const a = t.args.map((x) => evaluate(x, env))
    if (t.f === 'if') return a[0] ? a[1] : a[2]
    if (t.f === 'round') return Math.round(a[0] * 10 ** (a[1] ?? 0)) / 10 ** (a[1] ?? 0)
    if (t.f === 'abs') return Math.abs(a[0])
    return Math[t.f](...a)
  }
  const x = evaluate(t.a, env)
  if (t.op === 'neg') return -x
  const y = evaluate(t.b!, env)
  switch (t.op) {
    case '+': return x + y
    case '-': return x - y
    case '*': return x * y
    case '/': return x / y
    case '<': return +(x < y)
    case '>': return +(x > y)
    case '<=': return +(x <= y)
    case '>=': return +(x >= y)
    case '==': return +(x === y)
    default: return +(x !== y)
  }
}
