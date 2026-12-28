// ```game — a decision against an opponent that reacts (docs/authoring-guide.md, "משחק מול יריב").
// Three shapes: טבלה (both choose together), מהלכים (in turns), הצעה (a number or a package).
// The converter works out by itself what the author claims ("יציב", "צפוי", "הכי טוב" …) and stops the build
// when the claim is wrong, so a wrong number never reaches the learner. The rules are in src/tools/game-core.ts.
// `t` holds what the converter already has: { blocksFrom, fields, fail, compile, options }.

import { MAX_ROUNDS, alwaysBetter, averageOf, best, bestOffers, bestPack, dealPay, offersOf, pileTree, playTree, priceFrom, stablePairs } from '../src/tools/game-core.ts'

const LINES = [
  'צורה', 'שמות', 'יחידה', 'סבבים', 'סיכוי לסבב נוסף', 'סוף', 'יריב', 'טעות בסבב', 'תוצאות הצד השני', 'הגרלה', 'השוואה', 'שרשרת',
  'יציב', 'עדיף תמיד', 'עדיף תמיד לצד השני',
  'צומת', 'מהלך', 'ערימה', 'צפוי',
  'הצעה', 'נסתר', 'מקבל', 'סיכויי הסכמה', 'בהסכמה', 'בלי הסכמה', 'ניסיונות', 'מילים', 'נושא', 'הכי טוב', 'מחיר בסוף',
]
const LINE = new RegExp(`^(${LINES.join('|')}):\\s*(.+)$`)
const TEXT = ['חיזוי', 'הכלל', 'שאלה', 'תשובה', 'מיומנות', 'משוב', 'הסבר', 'לפני סבב \\d+']
const SHAPES = { 'טבלה': 'table', 'מהלכים': 'moves', 'הצעה': 'offer' }
const WHO = { 'אני': 'me', 'הצד השני': 'them', 'גורל': 'chance' }
const OPTION_ITEM = /^\*\*([א-ה])[׳']\.\*\*\s*([\s\S]*)$/
const near = (a, b) => Math.abs(a - b) < 0.05
const NUM = '-?\\d+(?:\\.\\d+)?'

export function parseGame(src, where, t) {
  const fail = (m) => t.fail(where, `game: ${m}`)
  const line = {}
  const rest = []
  for (const l of src.split('\n')) {
    const m = l.trim().match(LINE)
    if (m) (line[m[1]] ??= []).push(m[2].trim())
    else rest.push(l)
  }
  const one = (k) => {
    if ((line[k]?.length ?? 0) > 1) fail(`"${k}:" appears twice`)
    return line[k]?.[0]
  }
  const split = (s, by) => (s ?? '').split(by).map((x) => x.trim()).filter(Boolean)
  const number = (s, name) => {
    if (!new RegExp(`^${NUM}$`).test(s ?? '')) fail(`${name}: "${s ?? ''}" is not a number`)
    return Number(s)
  }
  const pair = (s, name) => {
    const p = split(s, ',')
    if (p.length !== 2) fail(`${name}: "${s ?? ''}" should be two numbers, mine and then theirs`)
    return [number(p[0], name), number(p[1], name)]
  }
  const whole = (s, name, min, max) => {
    const n = number(s, name)
    if (!Number.isInteger(n) || n < min || n > max) fail(`${name} should be a whole number from ${min} to ${max}`)
    return n
  }

  const [pre, f] = t.fields(t.blocksFrom(rest.join('\n')), TEXT, ['תשובה', 'מיומנות'])
  const shape = SHAPES[one('צורה')]
  if (!shape) return fail(`"צורה:" should be ${Object.keys(SHAPES).join(' / ')}`)
  const names = split(one('שמות') ?? 'אני / הצד השני', '/')
  if (names.length !== 2) fail('"שמות:" needs two names, mine and theirs, separated by " / "')

  // A field that belongs to another shape is a mistake, not something to ignore.
  const OF = {
    table: ['סבבים', 'סיכוי לסבב נוסף', 'סוף', 'יריב', 'טעות בסבב', 'תוצאות הצד השני', 'הגרלה', 'השוואה', 'שרשרת', 'יציב', 'עדיף תמיד', 'עדיף תמיד לצד השני'],
    moves: ['יריב', 'צומת', 'מהלך', 'ערימה', 'צפוי'],
    offer: ['יריב', 'הצעה', 'נסתר', 'מקבל', 'סיכויי הסכמה', 'בהסכמה', 'בלי הסכמה', 'ניסיונות', 'מילים', 'נושא', 'הכי טוב', 'מחיר בסוף', 'השוואה'],
  }[shape]
  for (const k of Object.keys(line)) if (!['צורה', 'שמות', 'יחידה', ...OF].includes(k)) fail(`"${k}:" does not belong to this shape`)

  // ---------- the texts around the game ----------
  const guess = f['חיזוי']
  const guessList = guess?.blocks.find((b) => b.t === 'ul')
  const ask = f['שאלה']
  let question = null
  if (ask) {
    const list = ask.blocks.find((b) => b.t === 'ul')
    const options = list ? t.options(list.items, where) : []
    const letter = (f['תשובה']?.text ?? '').match(/^([א-ה])/)?.[1]
    const answer = options.find((o) => o.label[0] === letter)
    if (options.length < 2 || !answer) fail('"שאלה:" needs a list of options, and "תשובה:" that names one of them')
    const why = {}
    for (const it of f['משוב']?.blocks.find((b) => b.t === 'ul')?.items ?? []) {
      const m = it.match(OPTION_ITEM)
      const o = m && options.find((x) => x.label[0] === m[1])
      if (o) why[o.id] = m[2].trim()
      else fail(`"משוב:" has an item that names no option: "${it.slice(0, 30)}"`)
    }
    for (const o of options) if (!why[o.id]) fail(`"משוב:" has no item for ${o.label}`)
    question = { prompt: ask.blocks.filter((b) => b !== list), options, answerId: answer?.id ?? null, why, skill: f['מיומנות']?.text ?? '' }
  } else for (const k of ['תשובה', 'משוב', 'מיומנות']) if (f[k]) fail(`"${k}:" without "שאלה:"`)
  if (!f['הסבר']?.blocks.length) fail('missing "הסבר:"')

  const table = shape === 'table' ? pre.find((b) => b.t === 'table') : null
  const before = {}
  for (const k of Object.keys(f)) {
    const m = k.match(/^לפני סבב (\d+)$/)
    if (m) before[Number(m[1]) - 1] = f[k].blocks
  }
  if (Object.keys(before).length && shape !== 'table') fail('"לפני סבב" works only in a table game')
  const base = {
    shape,
    prompt: pre.filter((b) => b !== table),
    names,
    unit: one('יחידה') ?? '',
    guess: guess ? { prompt: guess.blocks.filter((b) => b !== guessList), options: guessList?.items ?? null } : null,
    rule: f['הכלל']?.blocks ?? [],
    question,
    explain: f['הסבר']?.blocks ?? [],
  }

  // ---------- טבלה ----------
  if (shape === 'table') {
    if (!table) return fail('a table game needs a table of results')
    const theirs = table.head.slice(1)
    const mine = table.rows.map((r) => r[0])
    if (mine.length < 2 || mine.length > 3 || theirs.length < 2 || theirs.length > 3) fail('the table needs 2 or 3 options for each side, to fit a phone')
    const pay = table.rows.map((r) =>
      r.slice(1).map((c) => {
        const p = split(c, ',')
        if (p.length < 1 || p.length > 2) fail(`the cell "${c}" should hold one or two numbers`)
        return [number(p[0], 'a cell'), p.length > 1 ? number(p[1], 'a cell') : null]
      }),
    )
    const both = pay.every((r) => r.every((c) => c[1] !== null))
    if (!both && pay.some((r) => r.some((c) => c[1] !== null))) fail('either every cell has results for both sides, or none has')
    const find = (list, name) => {
      const i = list.indexOf(name)
      if (i < 0) fail(`"${name}" is not an option (use ${list.join(' / ')})`)
      return Math.max(0, i)
    }
    const more = one('סיכוי לסבב נוסף') ? number(one('סיכוי לסבב נוסף').replace('%', ''), 'סיכוי לסבב נוסף') : null
    if (more !== null && !(more > 0 && more <= 90)) fail('"סיכוי לסבב נוסף:" should be from 1% to 90%')
    if (more !== null && one('סבבים')) fail('use "סבבים:" or "סיכוי לסבב נוסף:", not both')
    const rounds = more === null ? whole(one('סבבים') ?? '1', '"סבבים:"', 1, MAX_ROUNDS) : 1
    const percents = (s, n, name) => {
      const p = split(s, ',').map((x) => number(x.replace('%', ''), name))
      if (p.length !== n || p.reduce((a, b) => a + b, 0) !== 100) fail(`${name}: needs ${n} percentages that add up to 100`)
      return p
    }
    const same = mine.join('|') === theirs.join('|')
    const stable = both ? stablePairs(pay) : []
    const rivals = (line['יריב'] ?? []).map((s) => {
      const [kind, arg = ''] = s.split('|').map((x) => x.trim())
      const needsTheirs = () => both || fail(`"${kind}" needs results for both sides`)
      switch (kind) {
        case 'קבוע':
          return { k: 'fixed', moves: split(arg, ',').map((x) => find(theirs, x)) }
        case 'לפי סיכוי':
          return { k: 'chance', weights: percents(arg, theirs.length, 'יריב') }
        case 'מחקה':
          if (!same) fail('"מחקה" needs the same options on both sides')
          return { k: 'copy', first: find(theirs, arg) }
        case 'עד ההפרה הראשונה':
          if (!same || mine.length !== 2) fail(`"${kind}" needs the same two options on both sides`)
          return { k: 'grudge', good: find(theirs, arg) }
        case 'מגיב למהלך הקודם':
          needsTheirs()
          return { k: 'reply', first: find(theirs, arg) }
        case 'מזהה הרגלים':
          needsTheirs()
          return { k: 'habits' }
        case 'מחושב':
          needsTheirs()
          if (stable.length !== 1) fail(`"מחושב" needs exactly one stable pair, and this table has ${stable.length}`)
          return { k: 'computed', move: stable[0]?.them ?? 0 }
        default:
          fail(`unknown opponent "${kind}"`)
          return { k: 'habits' }
      }
    })
    if (!rivals.length) fail('missing "יריב:"')
    if (rivals.some((r) => r.k === 'fixed' && !r.moves.length)) fail('"יריב: קבוע | …" needs the option it plays')
    const slip = one('טעות בסבב') ? whole(one('טעות בסבב'), '"טעות בסבב:"', 1, MAX_ROUNDS) : null
    if (slip && theirs.length !== 2) fail('"טעות בסבב:" needs two options for the other side')
    if (slip && more === null && slip > rounds) fail('"טעות בסבב:" is after the last round')

    // What the author claims, checked against the table.
    if (one('יציב')) {
      const want = one('יציב') === 'אין' ? [] : split(one('יציב'), ';').map((p) => split(p, ',')).map(([a, b]) => `${find(mine, a)}:${find(theirs, b)}`)
      const real = stable.map((s) => `${s.me}:${s.them}`)
      if (!both || want.length !== real.length || want.some((w) => !real.includes(w)))
        fail(`"יציב:" is wrong. The stable pairs are: ${stable.map((s) => `${mine[s.me]}, ${theirs[s.them]}`).join('; ') || 'אין'}`)
    }
    const better = (key, list, own) => {
      if (!one(key)) return
      const i = alwaysBetter(own)
      if ((one(key) === 'אין' ? -1 : find(list, one(key))) !== i) fail(`"${key}:" is wrong. The right value is: ${i < 0 ? 'אין' : list[i]}`)
    }
    better('עדיף תמיד', mine, pay.map((r) => r.map((c) => c[0])))
    better('עדיף תמיד לצד השני', theirs, theirs.map((_, j) => pay.map((r) => r[j][1] ?? 0)))

    const goodOf = () => {
      const g = rivals.find((r) => r.k === 'grudge' || r.k === 'copy')
      if (!g || mine.length !== 2) fail('"השוואה:" with a strategy needs two options, and an opponent of the kind "מחקה" or "עד ההפרה הראשונה"')
      return g?.k === 'grudge' ? g.good : (g?.first ?? 0)
    }
    const PLAN = { 'מחקה': 'copy', 'סולח פעם אחת': 'forgive', 'לא סולח': 'grudge' }
    const plans = one('השוואה')
      ? split(one('השוואה'), ',').map((s) => (PLAN[s] ? { k: PLAN[s], good: goodOf() } : { k: 'always', move: find(mine, s) }))
      : mine.map((_, move) => ({ k: 'always', move }))
    const reveal = one('תוצאות הצד השני')?.match(/^מסבב (\d+)$/)
    if (one('תוצאות הצד השני') && (!reveal || !both)) fail('"תוצאות הצד השני:" should be "מסבב 2", in a table with results for both sides')
    if (one('סוף') && one('סוף') !== 'לא ידוע') fail('"סוף:" can only be "לא ידוע"')
    if (one('שרשרת') && !both) fail('"שרשרת:" needs results for both sides')
    for (const k of Object.keys(before)) if (more === null && (k < 1 || k >= rounds)) fail(`"לפני סבב ${Number(k) + 1}" is outside the game`)
    return {
      ...base,
      before,
      table: { mine, theirs, pay, rounds, more, rivals, slip },
      hideEnd: one('סוף') === 'לא ידוע',
      revealAt: reveal ? Number(reveal[1]) - 1 : 0,
      dice: one('הגרלה') ? percents(one('הגרלה'), mine.length, 'הגרלה') : null,
      plans,
      chainFrom: one('שרשרת') ? find(mine, one('שרשרת')) : null,
    }
  }

  // ---------- מהלכים ----------
  if (shape === 'moves') {
    const rival = one('יריב') ?? 'מחושב'
    if (!['מחושב', 'לפי המסומן'].includes(rival)) fail('in a game of moves, "יריב:" should be "מחושב" or "לפי המסומן"')
    const computed = rival === 'מחושב'
    let nodes = []
    const pile = one('ערימה')
    if (pile) {
      const [size, takes] = pile.split('|')
      const list = split(takes, ',').map((x) => whole(x, '"ערימה:"', 1, 5))
      if (!list.includes(1)) fail('"ערימה:" must allow taking one, so the game can always end')
      if (line['צומת'] || line['מהלך'] || !computed) fail('"ערימה:" builds the moves by itself, with a computed opponent')
      nodes = pileTree(whole(size.trim(), '"ערימה:"', 2, 15), list)
    } else {
      for (const s of line['צומת'] ?? []) {
        const [id, who, text = ''] = s.split('|').map((x) => x.trim())
        if (nodes.some((n) => n.id === id)) fail(`the node "${id}" is defined twice`)
        if (!WHO[who]) fail(`the node "${id}" should belong to ${Object.keys(WHO).join(' / ')}`)
        nodes.push({ id, who: WHO[who] ?? 'me', text, moves: [] })
      }
      for (const s of line['מהלך'] ?? []) {
        const [from, label, to = '', extra = ''] = s.split('|').map((x) => x.trim())
        const node = nodes.find((n) => n.id === from)
        const end = to.match(/^סוף\s+(.+)$/)
        if (!node) {
          fail(`the move "${label}" starts at an unknown node "${from}"`)
          continue
        }
        if (!end && !nodes.some((n) => n.id === to)) fail(`the move "${label}" leads to "${to}", which is not a node (or "סוף 20, 60")`)
        // Nodes are written in the order of play, so the game always ends.
        if (!end && nodes.findIndex((n) => n.id === to) <= nodes.indexOf(node)) fail(`the move "${label}" goes back; write the nodes in the order of play`)
        const chance = node.who === 'chance'
        if (chance && !/^\d+%$/.test(extra)) fail(`the move "${label}" needs a chance, like "50%"`)
        if (!chance && extra && extra !== 'כך יבחר') fail(`the move "${label}": unknown note "${extra}"`)
        node.moves.push({ label, to: end ? null : to, pay: end ? pair(end[1], `the move "${label}"`) : null, weight: chance ? parseInt(extra) : null, pick: extra === 'כך יבחר' })
      }
      if (!nodes.length) return fail('a game of moves needs "צומת:" and "מהלך:" lines, or "ערימה:"')
      if (!nodes.some((n) => n.who === 'me')) fail('the learner has nothing to choose')
      let ok = true
      for (const n of nodes) {
        const picks = n.moves.filter((m) => m.pick).length
        if (n.moves.length < 2) ok = fail(`the node "${n.id}" needs at least two moves`) ?? false
        if (n.who === 'chance' && n.moves.reduce((s, m) => s + (m.weight ?? 0), 0) !== 100) fail(`the chances at "${n.id}" should add up to 100%`)
        if (picks && (computed || n.who !== 'them')) fail(`"כך יבחר" belongs only to the other side, with "יריב: לפי המסומן"`)
        if (!computed && n.who === 'them' && picks !== 1) ok = fail(`mark one move at "${n.id}" with "כך יבחר"`) ?? false
        if (nodes.indexOf(n) && !nodes.some((k) => k.moves.some((m) => m.to === n.id))) fail(`no move leads to the node "${n.id}"`)
      }
      if (!ok || nodes.some((n) => n.moves.some((m) => m.to && !nodes.some((k) => k.id === m.to)))) return null
    }
    const tree = { nodes, computed }
    if (!pile) {
      // A tie would make "the computed opponent" depend on the order of the lines.
      for (const n of nodes.filter((n) => n.who === 'them' && computed)) {
        const alt = { nodes: nodes.map((k) => (k === n ? { ...n, moves: [...n.moves].reverse() } : k)), computed }
        if (alt.nodes[nodes.indexOf(n)].moves[best(alt, alt.nodes[nodes.indexOf(n)])] !== n.moves[best(tree, n)]) fail(`at "${n.id}" two moves are equally good for the other side`)
      }
    }
    if (one('צפוי')) {
      if (nodes.some((n) => n.who === 'chance')) fail('"צפוי:" does not work with chance')
      const choices = []
      let at
      while ((at = playTree(tree, 0, 0, choices).at)) choices.push(best(tree, at))
      const path = playTree(tree, 0, 0, choices).steps.map((s) => s.move.label)
      if (path.join(', ') !== split(one('צפוי'), ',').join(', ')) fail(`"צפוי:" is wrong. Playing well leads to: ${path.join(', ')}`)
    }
    return { ...base, tree, pile: pile ? parseInt(pile) : null }
  }

  // ---------- הצעה ----------
  const words = split(one('מילים') ?? 'התקבלה / נדחתה', '/')
  if (words.length !== 2) fail('"מילים:" needs two words, for yes and for no')
  const tries = whole(one('ניסיונות') ?? '1', '"ניסיונות:"', 1, 12)
  const rival = split(one('יריב'), '|')
  if (!base.rule.length && !(rival[0] === 'מוותר כמוני')) fail('missing "הכלל:", which tells the learner how the other side decided')

  if (line['נושא']) {
    const issues = line['נושא'].map((s) => {
      const [label, list = ''] = s.split('|').map((x) => x.trim())
      const levels = split(list, '/').map((l) => {
        const m = l.match(new RegExp(`^(.+?)\\s+(${NUM}\\s*,\\s*${NUM})$`))
        if (!m) fail(`"${label}": "${l}" should end with two numbers, mine and theirs`)
        return { label: m?.[1] ?? l, pay: m ? pair(m[2], label) : [0, 0] }
      })
      if (levels.length < 2 || levels.length > 4) fail(`"${label}" needs 2 to 4 choices`)
      return { label, levels }
    })
    if (issues.length < 2 || issues.length > 4) fail('a package needs 2 to 4 issues')
    const need = (one('מקבל') ?? '').match(new RegExp(`^לפחות (${NUM})$`))
    if (!need) return fail('in a package, "מקבל:" should be "לפחות 7", the result the other side needs')
    const pack = { issues, need: Number(need[1]), tries, none: one('בלי הסכמה') ? pair(one('בלי הסכמה'), 'בלי הסכמה') : [0, 0] }
    const top = bestPack(pack)
    if (!top) fail('the other side accepts no package at all')
    if (one('הכי טוב') && !near(top?.pay[0] ?? NaN, number(one('הכי טוב'), 'הכי טוב'))) fail(`"הכי טוב:" is wrong. The best accepted package gives ${top?.pay[0]}`)
    return { ...base, pack, words }
  }

  const [label, unit = '', range = ''] = (one('הצעה') ?? '').split('|').map((x) => x.trim())
  if (!label) return fail('an offer game needs "הצעה: label | unit | min..max | step", or "נושא:" lines')
  const known = new Set(['x'])
  let hidden = null
  if (one('נסתר')) {
    const [id, name, list] = one('נסתר').split('|').map((x) => x.trim())
    if (!/^[A-Za-z_]\w*$/.test(id) || id === 'x') fail('"נסתר:" starts with a name in English letters, other than x')
    hidden = { id, label: name, values: split(list, ',').map((v) => number(v, 'נסתר')) }
    if (hidden.values.length < 2 || hidden.values.length > 20) fail('"נסתר:" needs 2 to 20 values')
    known.add(id)
  }
  const odds = one('סיכויי הסכמה')
  let accept
  if (odds) {
    accept = { k: 'chance', odds: split(odds, ',').map((s) => s.split('=').map((v) => number(v.replace('%', '').trim(), 'סיכויי הסכמה'))) }
    if (accept.odds.some((o) => o.length !== 2 || o[1] < 0 || o[1] > 100)) fail('"סיכויי הסכמה:" should look like "10 = 20%, 20 = 45%"')
    if (hidden) fail('use "נסתר:" or "סיכויי הסכמה:", not both')
  } else if (rival[0] === 'מוותר כמוני') {
    const get = (word) => number(rival.find((s) => s.startsWith(word))?.slice(word.length).trim(), `יריב › ${word}`)
    accept = { k: 'mirror', open: get('פותח'), floor: get('סף'), walk: get('פורש') }
    if (hidden) fail('"נסתר:" does not work with "מוותר כמוני"')
  } else if (one('מקבל')) accept = { k: 'formula', tree: t.compile(one('מקבל'), known, where) }
  else return fail('missing "מקבל:", "סיכויי הסכמה:" or "יריב: מוותר כמוני | פותח … | סף … | פורש …"')
  if (one('יריב') && accept.k !== 'mirror') fail('in an offer game, "יריב:" is only for "מוותר כמוני"')

  const formulas = (s, name) => {
    const p = split(s, '|')
    if (p.length !== 2) fail(`"${name}:" needs two formulas, mine and theirs, separated by " | "`)
    return [t.compile(p[0] ?? '0', known, where), t.compile(p[1] ?? '0', known, where)]
  }
  const r = range.match(new RegExp(`^(${NUM})\\s*\\.\\.\\s*(${NUM})$`))
  const step = Number((one('הצעה') ?? '').split('|')[3])
  if (accept.k !== 'chance' && (!r || !(step > 0) || !(Number(r[1]) < Number(r[2])))) return fail('"הצעה:" should be "label | unit | min..max | step"')
  const offer = {
    min: r ? Number(r[1]) : 0,
    max: r ? Number(r[2]) : 0,
    step: step || 1,
    accept,
    hidden,
    deal: formulas(one('בהסכמה'), 'בהסכמה'),
    none: formulas(one('בלי הסכמה') ?? '0 | 0', 'בלי הסכמה'),
    tries,
  }
  if (hidden && tries > 1) fail('with "נסתר:" one offer runs against every value, so there are no "ניסיונות:"')
  const all = offersOf(offer)
  if (all.length < 2 || all.length > 201) fail('there should be 2 to 201 possible offers')
  const bad = accept.k === 'mirror' ? all.some((x) => !dealPay(offer, x).every(Number.isFinite)) : all.some((x) => !averageOf(offer, x).all.every(Number.isFinite))
  if (bad) fail('a result is not a number')
  const listed = (s, name) =>
    split(s, ',').map((v) => {
      const n = number(v, name)
      if (!all.includes(n)) fail(`${name}: ${n} is not a possible offer`)
      return n
    })
  if (one('הכי טוב')) {
    if (accept.k === 'mirror') fail('with "מוותר כמוני" use "מחיר בסוף:"')
    else {
      const [xs, value] = one('הכי טוב').split('=')
      const top = bestOffers(offer)
      if (listed(xs, 'הכי טוב').join() !== top.offers.join() || !near(top.value, Number(value))) fail(`"הכי טוב:" is wrong. It should be: ${top.offers.join(', ')} = ${+top.value.toFixed(2)}`)
    }
  }
  if (one('מחיר בסוף')) {
    if (accept.k !== 'mirror') fail('"מחיר בסוף:" belongs only to "מוותר כמוני"')
    else
      for (const s of split(one('מחיר בסוף'), ',')) {
        const [x, want] = s.split('=').map((v) => v.trim())
        const real = priceFrom(offer, number(x, 'מחיר בסוף'))
        if (want === 'אין' ? real !== null : real === null || !near(real, Number(want))) fail(`"מחיר בסוף:" is wrong for ${x}. It should be: ${real ?? 'אין'}`)
      }
  }
  const spread = all.length <= 6 ? all : [0, 1, 2, 3, 4].map((i) => all[Math.round((i * (all.length - 1)) / 4)])
  return { ...base, offer, label, offerUnit: unit, words, compare: one('השוואה') ? listed(one('השוואה'), 'השוואה') : spread }
}
