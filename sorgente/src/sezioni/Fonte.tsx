import { useEffect, useRef, type CSSProperties } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import './fonte.css'

/* Alla fonte. Il nuovo King le pietre le trova dove nascono: nessun passaggio in mezzo.
   Scena ferma, tutta funzione dello scorrimento (reversibile, nessun ciclo di animazione).
   Una sola tela 2D, una griglia di caratteri fissa sullo schermo. Ogni pietra è un solido vero:
   la grezza è un ottaedro deformato (suddiviso e spinto in fuori, sempre più grande della tagliata),
   la tagliata ha tavola, corona, cintura e padiglione calcolati. Tutte e due ruotano in 3D, si proiettano
   e si rasterizzano sulla griglia (faccia per faccia, pittore), con la luce che accende le faccette.
   1. Buio: la grezza entra dal basso, le celle si accendono dalla faccia più illuminata.
   2. Taglio: le celle della grezza che non appartengono alla tagliata si staccano e cadono (lo scarto),
      sotto compare la tagliata, cella per cella, con un lampo; poi le linee delle faccette.
   3. Vassoio: la pietra scende nella prima sede di un vassoio di velluto; la stessa scena si ripete
      in piccolo e in fretta per altre quattro pietre (rosa, blu, smeraldo, spinello), ognuna col suo nome in mono.
   Testi: il titolo emerge dal buio dal basso; le parole del vassoio cadono e si posano come le pietre.
   Al tocco (telefono e tablet): toccare una pietra del vassoio la fa alzare, girare su sé stessa e brillare
   (un'animazione breve, l'unica a tempo della sezione; il ciclo si ferma appena finisce). */

// ---------------------------------------------------------------- geometria
type Mesh = { v: Float32Array; f: Int16Array[]; n: number }
type Piega = (x: number, z: number) => [number, number]
const PI = Math.PI

const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const caso = (seme: number) => () => {
  seme = (seme + 0x6d2b79f5) | 0
  let x = Math.imul(seme ^ (seme >>> 15), 1 | seme)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

/** Chiude il solido: ogni faccia viene girata in modo che la normale (regola della mano destra) punti fuori. */
function solido(P: number[], F: number[][]): Mesh {
  const n = P.length / 3
  let mx = 0, my = 0, mz = 0
  for (let i = 0; i < n; i++) { mx += P[i * 3]; my += P[i * 3 + 1]; mz += P[i * 3 + 2] }
  mx /= n; my /= n; mz /= n
  const f = F.map(q => {
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0
    for (let i = 0; i < q.length; i++) {
      const a = q[i] * 3, b = q[(i + 1) % q.length] * 3
      nx += (P[a + 1] - P[b + 1]) * (P[a + 2] + P[b + 2])
      ny += (P[a + 2] - P[b + 2]) * (P[a] + P[b])
      nz += (P[a] - P[b]) * (P[a + 1] + P[b + 1])
      cx += P[a]; cy += P[a + 1]; cz += P[a + 2]
    }
    cx /= q.length; cy /= q.length; cz /= q.length
    const fuori = nx * (cx - mx) + ny * (cy - my) + nz * (cz - mz) >= 0
    return Int16Array.from(fuori ? q : [...q].reverse())
  })
  return { v: Float32Array.from(P), f, n }
}

/** Brillante (57 faccette): tavola, 8 stelle, 8 aquiloni di corona, 16 faccette alte di cintura,
    8 principali di padiglione, 16 faccette basse di cintura. La piega deforma il contorno (ovale, cuscino, marquise). */
function brillante(pg: Piega): Mesh {
  const P: number[] = [], F: number[][] = []
  const add = (r: number, a: number, y: number) => { const [x, z] = pg(r * Math.cos(a), r * Math.sin(a)); P.push(x, y, z); return P.length / 3 - 1 }
  const A = PI / 4, T: number[] = [], S: number[] = [], G: number[] = [], L: number[] = []
  for (let k = 0; k < 8; k++) T.push(add(0.56, k * A, 0.3))
  for (let k = 0; k < 8; k++) S.push(add(0.79, (k + 0.5) * A, 0.155))
  for (let j = 0; j < 16; j++) G.push(add(1, j * A / 2, 0))
  for (let k = 0; k < 8; k++) L.push(add(0.22, (k + 0.5) * A, -0.67))
  const C = add(0, 0, -0.86)
  F.push(T.slice())
  for (let k = 0; k < 8; k++) {
    const k1 = (k + 1) % 8, km = (k + 7) % 8, g0 = G[2 * k], g1 = G[2 * k + 1], g2 = G[(2 * k + 2) % 16]
    F.push([T[k], T[k1], S[k]])
    F.push([T[k], S[k], g0, S[km]])
    F.push([S[k], g0, g1], [S[k], g1, g2])
    F.push([C, L[km], g0, L[k]])
    F.push([L[k], g0, g1], [L[k], g1, g2])
  }
  return solido(P, F)
}

/** Taglio smeraldo: gradini paralleli al contorno ottagonale, tre in corona e tre in padiglione. */
function gradini(): Mesh {
  const O = [[0.92, 0.82], [-0.92, 0.82], [-1.22, 0.52], [-1.22, -0.52], [-0.92, -0.82], [0.92, -0.82], [1.22, -0.52], [1.22, 0.52]]
  const anelli = [[0.64, 0.6, 0.27], [0.8, 0.78, 0.19], [0.92, 0.91, 0.09], [1, 1, 0], [0.8, 0.74, -0.27], [0.6, 0.48, -0.5], [0.44, 0.2, -0.7]]
  const P: number[] = [], F: number[][] = []
  for (const [sx, sz, y] of anelli) for (const [x, z] of O) P.push(x * sx, y, z * sz)
  F.push([0, 1, 2, 3, 4, 5, 6, 7])
  for (let a = 0; a < anelli.length - 1; a++) for (let j = 0; j < 8; j++) {
    const j1 = (j + 1) % 8
    F.push([a * 8 + j, a * 8 + j1, (a + 1) * 8 + j1, (a + 1) * 8 + j])
  }
  const u = (anelli.length - 1) * 8
  F.push([u, u + 1, u + 2, u + 3, u + 4, u + 5, u + 6, u + 7])
  return solido(P, F)
}

/** La grezza: ottaedro più grande della tagliata (la contiene tutta), suddiviso una volta e spinto in fuori a caso. */
function grezza(c: Mesh, seme: number): Mesh {
  let ex = 0, ez = 0
  for (let i = 0; i < c.n; i++) { ex = Math.max(ex, Math.abs(c.v[i * 3])); ez = Math.max(ez, Math.abs(c.v[i * 3 + 2])) }
  let k = 0
  for (let i = 0; i < c.n; i++) {
    const x = c.v[i * 3], y = c.v[i * 3 + 1], z = c.v[i * 3 + 2]
    k = Math.max(k, Math.abs(x) / ex + Math.abs(z) / ez + (y > 0 ? y / 0.9 : -y / 1.1))
  }
  k *= 1.04
  const P = [ex * k, 0, 0, -ex * k, 0, 0, 0, 0.9 * k, 0, 0, -1.1 * k, 0, 0, 0, ez * k, 0, 0, -ez * k]
  const base = [[2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0], [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5]]
  const mezzo = new Map<number, number>()
  const m = (a: number, b: number) => {
    const key = a < b ? a * 64 + b : b * 64 + a
    let i = mezzo.get(key)
    if (i === undefined) { P.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2); i = P.length / 3 - 1; mezzo.set(key, i) }
    return i
  }
  const F: number[][] = []
  for (const [a, b, cc] of base) { const ab = m(a, b), bc = m(b, cc), ca = m(cc, a); F.push([a, ab, ca], [ab, b, bc], [ca, bc, cc], [ab, bc, ca]) }
  const rnd = caso(seme)
  for (let i = 0; i < P.length / 3; i++) {
    const f = i < 6 ? 1 + rnd() * 0.12 : 1.03 + rnd() * 0.24
    P[i * 3] *= f; P[i * 3 + 1] *= f; P[i * 3 + 2] *= f
  }
  return solido(P, F)
}

const TONDO: Piega = (x, z) => [x, z]
const OVALE: Piega = (x, z) => [x * 1.3, z * 0.96]
const CUSCINO: Piega = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); const k = Math.pow(c ** 3.2 + s ** 3.2, -1 / 3.2) * 0.9; return [r * Math.cos(a) * k * 1.06, r * Math.sin(a) * k] }
const MARQUISE: Piega = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), s = Math.sin(a); return [r * Math.cos(a) * 1.62, r * Math.sign(s) * Math.pow(Math.abs(s), 1.6) * 0.92] }

type Gemma = { taglio: Mesh; grezza: Mesh; colore: string; luce: string; nome: string; forma: string; misura: number; giro: number }
const gemma = (taglio: Mesh, seme: number, colore: string, luce: string, nome: string, forma: string, misura: number, giro: number): Gemma =>
  ({ taglio, grezza: grezza(taglio, seme), colore, luce, nome, forma, misura, giro })
const GEMME: Gemma[] = [
  gemma(brillante(TONDO), 11, '#FFD23F', '#FFF4CC', 'Diamante · Fancy Vivid Yellow', 'Brillante rotondo', 1, 0.3),
  gemma(brillante(CUSCINO), 23, '#FF8DB6', '#FFE3EE', 'Diamante · Fancy Pink', 'Cuscino', 0.88, 1.1),
  gemma(brillante(MARQUISE), 37, '#74AEFF', '#E4EFFF', 'Diamante · Fancy Intense Blue', 'Marquise', 0.74, 2.0),
  gemma(gradini(), 41, '#2ECC7E', '#DAFFEA', 'Smeraldo', 'Taglio smeraldo', 0.82, 0.6),
  gemma(brillante(OVALE), 53, '#FF3E58', '#FFDDE2', 'Spinello', 'Ovale', 0.8, 1.6),
]
// finestre delle pietre piccole (inizio): entrano, si tagliano, prendono il nome
const FIN = [0, 0.585, 0.655, 0.725, 0.795]
const D_FIN = 0.075
const PRONTA = [0.585, ...FIN.slice(1).map(a => a + D_FIN)]      // da quando ogni pietra è tagliata e posata
const DUR_TOCCO = 1500                                          // ms del salto di una pietra toccata
/* Quanto sale e quanto scende la pietra grande (grezza e tagliata, a ogni giro, all'inclinazione della scena),
   in unità della sua misura: serve sul telefono a tenerla staccata dalla didascalia. Calcolato una volta. */
const [E_SU, E_GIU] = (() => {
  let su = 0, giu = 0
  const ct = Math.cos(0.42), st = Math.sin(0.42)
  for (const m of [GEMME[0].grezza, GEMME[0].taglio]) for (let k = 0; k < 48; k++) {
    const a = (k / 48) * 2 * PI, ca = Math.cos(a), sa = Math.sin(a)
    for (let i = 0; i < m.n; i++) {
      const x = m.v[i * 3], y = m.v[i * 3 + 1], z = m.v[i * 3 + 2], y2 = y * ct - (-x * sa + z * ca) * st
      if (y2 > su) su = y2; if (-y2 > giu) giu = -y2
    }
  }
  return [su, giu]
})()

// ---------------------------------------------------------------- caratteri
const RAMPA_G = ' .,:;~=+x%#'          // grezza: opaca, granulosa
const RAMPA_T = ' .·:-=+*#%@'          // tagliata
const SCARTO = ' .·:;'                 // scarto che cade, dal più lontano al più vicino
const GLIFI = '#%&@$*+=<>/\\01:-_|'
const GRIGIO = '#B5A894', GRIGIO_S = '#8A7E6E'
const LUCE = (() => { const l = [-0.5, 0.78, 0.62], n = Math.hypot(...l); return l.map(v => v / n) })()
const MEZZA = (() => { const h = [LUCE[0], LUCE[1], LUCE[2] + 1], n = Math.hypot(...h); return h.map(v => v / n) })()

/** Testo che passa da `a` a `b` decifrandosi: ogni carattere ha la sua soglia, prima è un glifo, poi quello giusto. */
function tra(a: string, b: string, v: number, seme: number) {
  if (v <= 0) return a
  if (v >= 1) return b
  const n = Math.max(a.length, b.length), passo = Math.floor(v * 30)
  let s = ''
  for (let i = 0; i < n; i++) {
    const soglia = 0.08 + 0.84 * (0.6 * (i / n) + 0.4 * hash(i, seme))
    const c = b[i] ?? ''
    if (v >= soglia) s += c
    else if (v >= soglia * 0.55) s += c === ' ' || c === '' ? (a[i] ?? '') : GLIFI[Math.floor(hash(i + seme * 31, passo) * GLIFI.length)]
    else s += a[i] ?? ''
  }
  return s.replace(/\s+$/, '')
}

const parole = (testo: string, da: number) => testo.split(' ').map((p, i) => (
  <span key={i} className="fo-w" style={{ '--i': da + i } as CSSProperties}>{p} </span>
))

export default function Fonte() {
  const ref = useRef<HTMLElement>(null)
  const scena = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), velluto = useRef<HTMLDivElement>(null)
  const cap = useRef<HTMLParagraphElement>(null), capT = useRef<HTMLSpanElement>(null)
  const et = useRef<(HTMLDivElement | null)[]>([]), etN = useRef<(HTMLElement | null)[]>([]), etF = useRef<(HTMLElement | null)[]>([])
  const passo = useRef<(t: number) => void>(() => {})
  const cache = useRef(new Float32Array(7).fill(-9))
  const invito = useRef<HTMLParagraphElement>(null)
  const intro = useRef<HTMLElement>(null)
  const tocchiAttivi = useRef(false)

  useAvanza(ref, 'scena', (t, el) => {
    if (fermo) return
    // la scena si sovrappone alla coda dell'Apertura: finché la pietra non è nel vassoio non prende i tocchi
    const tocc = t > 0.5
    if (tocc !== tocchiAttivi.current) { tocchiAttivi.current = tocc; if (scena.current) scena.current.style.pointerEvents = tocc ? '' : 'none' }
    const v = [
      dolce(tratto(t, 0, 0.075)),                                  // --ii titolo che emerge
      tratto(t, 0.03, 0.11),                                       // --il righe
      1 - tratto(t, 0.4, 0.47),                                    // --io uscita dell'apertura
      tratto(t, 0.07, 0.12) * (1 - tratto(t, 0.44, 0.49)),         // --ca didascalia sotto la pietra
      tratto(t, 0.52, 0.66),                                       // --vt testo del vassoio
      dolce(tratto(t, 0.46, 0.56)),                                // --vv velluto
      tratto(t, 0.88, 0.92),                                       // --tq invito a toccare (solo telefono)
    ]
    const nomi = ['--ii', '--il', '--io', '--ca', '--vt', '--vv', '--tq'], k = cache.current, s = el.style
    for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - k[i]) > 0.002 || (v[i] !== k[i] && (v[i] === 0 || v[i] === 1))) { k[i] = v[i]; s.setProperty(nomi[i], v[i].toFixed(3)) }
    passo.current(t)
  })

  useEffect(() => {
    const sc = scena.current!, c = tela.current!, g = c.getContext('2d')!
    // aloni colorati sotto le pietre e ombra nella sede: disegnati una volta
    const aloni = GEMME.map(gm => {
      const a = document.createElement('canvas'); a.width = a.height = 64
      const x = a.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32)
      r.addColorStop(0, gm.colore + '66'); r.addColorStop(0.45, gm.colore + '1c'); r.addColorStop(1, gm.colore + '00')
      x.fillStyle = r; x.fillRect(0, 0, 64, 64); return a
    })
    const ombra = document.createElement('canvas'); ombra.width = ombra.height = 64
    { const x = ombra.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32)
      r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.6, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)')
      x.fillStyle = r; x.fillRect(0, 0, 64, 64) }

    // misura e griglia
    let W = 0, H = 0, dpr = 1, tel = false, cw = 7, ch = 12, cols = 0, rows = 0, font = ''
    let bx = 0, by = 0, bS0 = 0, bS1 = 0, base = 0
    const sx = new Float32Array(5), sy = new Float32Array(5), sS = new Float32Array(5)
    let lumR = new Float32Array(0), lumC = new Float32Array(0), bordo = new Uint8Array(0), scarto = new Uint8Array(0), usata = new Uint8Array(0)
    let R1 = new Float32Array(0), R2 = new Float32Array(0), R3 = new Float32Array(0)
    let SP: string[] = []
    let tt = fermo ? 1 : 0, ultimo: string[] = []
    // pietre toccate: quando (ms) e quanto brillano adesso
    const tocchi = new Float64Array(5).fill(-1e9)
    let brilla = 0, rafT = 0, passoRiga = 0
    let lung = 1, tDis = -1, vista = true                           // lunghezza della scena (px), ultimo t disegnato, sezione vicina allo schermo

    // buffer del solido corrente
    const RX = new Float32Array(160), RY = new Float32Array(160), RZ = new Float32Array(160), SX = new Float32Array(160), SY = new Float32Array(160)
    const ORD = new Int16Array(96), PROF = new Float32Array(96), LF = new Float32Array(96)
    const EX = new Float32Array(24), EY = new Float32Array(24), EL = new Float32Array(24)
    let nVis = 0, q0 = 0, q1 = 0, w0 = 0, w1 = 0                       // facce visibili; riquadro proiettato (px)
    // righe per strato: 0 grezza, 1 tagliata, 2 luce
    const RS: string[][] = [[], [], []], RA: Int32Array[] = [new Int32Array(0), new Int32Array(0), new Int32Array(0)]

    const misura = () => {
      W = sc.clientWidth; H = sc.clientHeight
      if (!W || !H) return
      tel = W < 820 || tocco
      // telefono: tela a densità 1,25 e griglia un po' più rada (meno lavoro per fotogramma)
      dpr = Math.min(devicePixelRatio || 1, W < 820 ? 1.25 : 1.5)
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr)
      lung = Math.max(1, (ref.current?.offsetHeight ?? H) - H)
      const f = W < 820 ? 11 : tel ? 10.5 : lim(W / 170, 10, 12.5)
      font = `500 ${f.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
      g.font = font; cw = g.measureText('M').width || f * 0.6; ch = f * 1.18
      // i glifi si preparano adesso (tinta invisibile, il disegno che segue cancella): il primo fotogramma visibile resta leggero
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 0.003; g.fillStyle = '#000'; g.fillText(RAMPA_G + RAMPA_T + SCARTO, 0, 10); g.globalAlpha = 1
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch)
      const n = cols * rows
      lumR = new Float32Array(n); lumC = new Float32Array(n); bordo = new Uint8Array(n); scarto = new Uint8Array(n); usata = new Uint8Array(rows)
      R1 = new Float32Array(n); R2 = new Float32Array(n); R3 = new Float32Array(n)
      for (let i = 0; i < n; i++) { R1[i] = hash(i, 1); R2[i] = hash(i, 2); R3[i] = hash(i, 3) }
      SP = []; let sp = ''; for (let i = 0; i <= cols; i++) { SP.push(sp); sp += ' ' }
      for (let k = 0; k < 3; k++) { RS[k] = new Array(rows).fill(''); RA[k] = new Int32Array(rows) }

      const pad = lim(W * 0.05, 20, 72), alto = 51
      let capY = -1
      if (W < 820) {
        // telefono: pietra grande più grande, vassoio a righe con pietre grandi abbastanza da leggerne le faccette.
        // La didascalia sta ben sopra il titolo (che è in basso) e la pietra, anche grezza e ingrandita, le resta sopra:
        // se lo schermo è basso la pietra si fa un po' più piccola invece di toccare le scritte.
        const it = intro.current ? intro.current.offsetTop : alto + (H - alto) * 0.6
        capY = it - 34 - 12
        const su = alto + 14, giu = capY - 26
        bS0 = Math.min(W * 0.255, (H - alto) * 0.13, (giu - su) / ((E_SU + E_GIU) * 1.2)); bS1 = bS0 * 1.2
        bx = W / 2; by = Math.max(su + E_SU * bS1, Math.min(alto + (H - alto) * 0.3, giu - E_GIU * bS1))
        base = Math.min(44, W * 0.118)
        passoRiga = (H - alto) * 0.118
        for (let i = 0; i < 5; i++) { sx[i] = pad + base * 1.3; sy[i] = alto + (H - alto) * 0.39 + i * passoRiga; sS[i] = base * GEMME[i].misura }
      } else if (tel) {
        bS0 = W * 0.64 / 3.4; bx = W / 2; by = alto + (H - alto) * 0.3; bS1 = bS0 * 1.22
        base = Math.min(27, W * 0.072)
        for (let i = 0; i < 5; i++) { sx[i] = pad + 40; sy[i] = alto + (H - alto) * (0.415 + i * 0.116); sS[i] = base * GEMME[i].misura }
      } else {
        bS0 = Math.min((H - alto) * 0.6 / 3.3, W * 0.3 / 3.4); bx = W * 0.66; by = alto + (H - alto) * 0.5; bS1 = bS0 * 1.32
        const slot = (W - 2 * pad) / 5, ty = fermo ? alto + (H - alto) * 0.42 : alto + (H - alto) * 0.66
        base = Math.min(slot / 3.4, (H - alto) * 0.1)
        for (let i = 0; i < 5; i++) { sx[i] = pad + slot * (i + 0.5); sy[i] = ty; sS[i] = base * GEMME[i].misura }
      }
      // posti fissi del DOM: didascalia, nomi, velluto
      const cp = cap.current
      if (cp) { cp.style.left = `${bx}px`; cp.style.top = `${capY >= 0 ? capY : by + bS0 * (tel ? 1.75 : 1.85)}px` }
      for (let i = 0; i < 5; i++) {
        const e = et.current[i]; if (!e) continue
        if (W < 820) { const l = sx[i] + base * 1.6 + 20; e.style.left = `${l}px`; e.style.top = `${sy[i]}px`; e.style.maxWidth = `${W - l - pad * 0.5 - 14}px` }
        else if (tel) { e.style.left = `${sx[i] + 62}px`; e.style.top = `${sy[i]}px` }
        else { e.style.left = `${sx[i]}px`; e.style.top = `${sy[i] + base * 1.25 + 14}px` }
      }
      const v = velluto.current
      if (v) {
        if (W < 820) { v.style.left = `${pad * 0.5}px`; v.style.right = `${pad * 0.5}px`; v.style.top = `${sy[0] - passoRiga * 0.55}px`; v.style.height = `${sy[4] - sy[0] + passoRiga * 1.1}px` }
        else if (tel) { v.style.left = `${pad * 0.5}px`; v.style.right = `${pad * 0.5}px`; v.style.top = `${sy[0] - 40}px`; v.style.height = `${sy[4] - sy[0] + 80}px` }
        else { v.style.left = `${pad * 0.55}px`; v.style.right = `${pad * 0.55}px`; v.style.top = `${sy[0] - base * 1.7}px`; v.style.height = `${base * 3.15 + 92}px` }
      }
      const iv = invito.current
      if (iv) iv.style.top = `${sy[4] + passoRiga * 0.55 + 14}px`
      // un disegno di prova a metà scena, subito ricoperto: prepara il codice della pietra prima del primo fotogramma visibile
      if (!fermo) disegna(0.3)
      disegna(tt)
    }

    // proiezione: imbardata, poi inclinazione verso chi guarda; riquadro in px
    const proietta = (m: Mesh, yaw: number, tilt: number, X: number, Y: number, S: number) => {
      const ca = Math.cos(yaw), sa = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), v = m.v
      q0 = w0 = 1e9; q1 = w1 = -1e9
      for (let i = 0; i < m.n; i++) {
        const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct
        RX[i] = x1; RY[i] = y2; RZ[i] = z2
        const px = X + x1 * S, py = Y - y2 * S
        SX[i] = px; SY[i] = py
        if (px < q0) q0 = px; if (px > q1) q1 = px; if (py < w0) w0 = py; if (py > w1) w1 = py
      }
    }

    // facce visibili, ordinate dalla più lontana; luce di ogni faccia
    const scegli = (m: Mesh, taglio: boolean, yaw: number, seme: number) => {
      nVis = 0
      for (let fi = 0; fi < m.f.length; fi++) {
        const q = m.f[fi], k = q.length
        let nx = 0, ny = 0, nz = 0, z = 0
        for (let i = 0; i < k; i++) {
          const a = q[i], b = q[(i + 1) % k]
          nx += (RY[a] - RY[b]) * (RZ[a] + RZ[b]); ny += (RZ[a] - RZ[b]) * (RX[a] + RX[b]); nz += (RX[a] - RX[b]) * (RY[a] + RY[b])
          z += RZ[a]
        }
        const nn = Math.hypot(nx, ny, nz) || 1
        nx /= nn; ny /= nn; nz /= nn
        if (nz <= 0.02) continue
        const d = Math.max(0, nx * LUCE[0] + ny * LUCE[1] + nz * LUCE[2])
        let l: number
        if (taglio) {
          const h = Math.max(0, nx * MEZZA[0] + ny * MEZZA[1] + nz * MEZZA[2])
          const sp = Math.sin(fi * 7.31 + yaw * 3.7 + seme), lampo = sp > 0.8 ? (sp - 0.8) / 0.2 : 0
          l = 0.14 + 0.46 * d + 0.8 * Math.pow(h, 26) + 0.55 * lampo + brilla * (0.25 + 0.5 * lampo + 0.3 * d)
        } else l = 0.1 + 0.66 * d + 0.12 * hash(fi, seme)
        // inserimento ordinato per profondità
        let j = nVis++
        const p = z / k
        while (j > 0 && PROF[j - 1] > p) { ORD[j] = ORD[j - 1]; PROF[j] = PROF[j - 1]; LF[j] = LF[j - 1]; j-- }
        ORD[j] = fi; PROF[j] = p; LF[j] = Math.min(l, 1)
      }
    }

    // rasterizza le facce visibili sulla griglia: luce per cella (+ un filo di grana), bordo se vicino a uno spigolo
    const rasterizza = (m: Mesh, lum: Float32Array, conBordo: boolean, tol: number) => {
      for (let o = 0; o < nVis; o++) {
        const fi = ORD[o], q = m.f[fi], k = q.length, fl = LF[o]
        let A = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
        for (let i = 0; i < k; i++) {
          const a = q[i], b = q[(i + 1) % k]
          A += SX[a] * SY[b] - SX[b] * SY[a]
          EX[i] = SX[b] - SX[a]; EY[i] = SY[b] - SY[a]; EL[i] = Math.hypot(EX[i], EY[i]) || 1
          if (SX[a] < x0) x0 = SX[a]; if (SX[a] > x1) x1 = SX[a]; if (SY[a] < y0) y0 = SY[a]; if (SY[a] > y1) y1 = SY[a]
        }
        const s = A >= 0 ? 1 : -1
        const c0 = Math.max(0, Math.floor(x0 / cw - 0.5)), c1 = Math.min(cols - 1, Math.ceil(x1 / cw - 0.5))
        const r0 = Math.max(0, Math.floor(y0 / ch - 0.5)), r1 = Math.min(rows - 1, Math.ceil(y1 / ch - 0.5))
        for (let r = r0; r <= r1; r++) {
          const y = (r + 0.5) * ch
          for (let cc = c0; cc <= c1; cc++) {
            const x = (cc + 0.5) * cw
            let md = 1e9
            for (let i = 0; i < k; i++) {
              const a = q[i]
              const d = s * (EX[i] * (y - SY[a]) - EY[i] * (x - SX[a])) / EL[i]
              if (d < 0) { md = -1; break }
              if (d < md) md = d
            }
            if (md < 0) continue
            const idx = r * cols + cc
            lum[idx] = Math.max(0.02, fl + (R3[idx] - 0.5) * 0.1)
            if (conBordo) bordo[idx] = md < tol ? 1 : 0
          }
        }
      }
    }

    const metti = (k: number, r: number, cc: number, ch2: string) => {
      const s = RS[k][r]
      if (!s) { RS[k][r] = ch2; RA[k][r] = cc }
      else { const fine = RA[k][r] + s.length; RS[k][r] = s + SP[cc - fine] + ch2 }
    }

    /** Una pietra: grezza che entra (e), scarto che cade e tagliata che compare (q: 0..1 taglio, oltre 1 lo scarto finisce di cadere). */
    const pietra = (gm: Gemma, gi: number, yaw: number, tilt: number, X: number, Y: number, S: number, e: number, q: number) => {
      if (e <= 0) return                                             // ancora tutta al buio (la scena sta sopra la coda dell'Apertura)
      const p = lim(q), conGrezza = q < 1.45, grande = S > 60
      // 1. grezza
      let c0 = cols, c1 = -1, r0 = rows, r1 = -1
      const allarga = () => {
        c0 = Math.min(c0, Math.max(0, Math.floor(q0 / cw) - 1)); c1 = Math.max(c1, Math.min(cols - 1, Math.ceil(q1 / cw) + 1))
        r0 = Math.min(r0, Math.max(0, Math.floor(w0 / ch) - 1)); r1 = Math.max(r1, Math.min(rows - 1, Math.ceil(w1 / ch) + 1))
      }
      let Rpx = 1
      if (conGrezza) {
        proietta(gm.grezza, yaw, tilt, X, Y, S); allarga(); Rpx = Math.max(q1 - q0, w1 - w0) / 2 || 1
        scegli(gm.grezza, false, yaw, gi); rasterizza(gm.grezza, lumR, false, 0)
      }
      // 2. tagliata
      proietta(gm.taglio, yaw, tilt, X, Y, S); allarga()
      if (!conGrezza) Rpx = Math.max(q1 - q0, w1 - w0) / 2 || 1
      scegli(gm.taglio, true, yaw, gi * 1.7); rasterizza(gm.taglio, lumC, grande, grande ? Math.min(cw, ch) * 0.42 : 0)
      if (c1 < c0 || r1 < r0) return
      // 3. composizione delle celle
      const G = rows / 0.17, D = tel ? 4 : 6
      for (let r = r0; r <= r1; r++) {
        RS[0][r] = ''; RS[1][r] = ''; RS[2][r] = ''
        const y = (r + 0.5) * ch
        for (let cc = c0; cc <= c1; cc++) {
          const idx = r * cols + cc, iR = lumR[idx], iC = lumC[idx]
          if (iR === 0 && iC === 0) continue
          lumR[idx] = 0; lumC[idx] = 0
          const bd = bordo[idx]; bordo[idx] = 0
          if (e < 1 && (1 - Math.max(iR, iC)) * 0.45 + R1[idx] * 0.55 > e * 1.06) continue      // ancora al buio
          if (iC > 0) {
            const thC = 0.42 + 0.5 * R2[idx]
            if (p >= thC) {
              const dt = p - thC, v = bd ? iC * 0.3 : iC
              if (dt < 0.05) metti(2, r, cc, RAMPA_T[8 + Math.floor(R1[idx] * 2.99)])           // lampo della cella che si scopre
              else if (v > 0.8) metti(2, r, cc, RAMPA_T[Math.min(10, 7 + Math.floor((v - 0.8) * 20))])
              else metti(1, r, cc, RAMPA_T[Math.max(1, Math.min(9, 1 + Math.floor(v * 10)))])
            } else metti(0, r, cc, RAMPA_G[Math.max(1, Math.min(10, 1 + Math.floor((iR || 0.4) * 10)))])
          } else if (conGrezza) {
            const x = (cc + 0.5) * cw, dn = lim(Math.hypot(x - X, y - Y) / Rpx)
            const th = 0.04 + 0.5 * R1[idx] + 0.3 * (1 - dn)
            if (q < th) { metti(0, r, cc, RAMPA_G[Math.max(1, Math.min(10, 1 + Math.floor(iR * 10)))]); continue }
            const dt = q - th
            if (dt > 0.42) continue
            const rr = r + Math.floor(dt * dt * G), c2 = cc + Math.round(dt * (R3[idx] - 0.5) * D)
            if (rr >= rows || c2 < 0 || c2 >= cols) continue
            scarto[rr * cols + c2] = Math.max(1, 4 - Math.floor(dt * 9)); usata[rr] = 1
          }
        }
      }
      // 4. alone, strati, linee delle faccette
      const sv = e * (0.35 + 0.65 * dolce(tratto(p, 0.45, 1)))
      if (sv > 0.01) { const Ra = S * (grande ? 1.9 : 2.1); g.globalAlpha = sv * (grande ? 0.5 : 0.6); g.drawImage(aloni[gi], X - Ra, Y - Ra * 0.8, Ra * 2, Ra * 2) }
      const col = [GRIGIO, gm.colore, gm.luce], alfa = [0.9, 0.94, 1]
      for (let k = 0; k < 3; k++) {
        g.fillStyle = col[k]; g.globalAlpha = alfa[k]
        const RSk = RS[k], RAk = RA[k]
        for (let r = r0; r <= r1; r++) if (RSk[r]) g.fillText(RSk[r], RAk[r] * cw, (r + 0.5) * ch)
      }
      const lin = dolce(tratto(p, 0.6, 1)) * e
      if (lin > 0.01) {
        g.strokeStyle = gm.luce; g.lineWidth = grande ? 0.8 : 0.7; g.globalAlpha = lin * (grande ? 0.32 : 0.45)
        g.beginPath()
        for (let o = 0; o < nVis; o++) {
          const qf = gm.taglio.f[ORD[o]]
          g.moveTo(SX[qf[0]], SY[qf[0]])
          for (let i = 1; i < qf.length; i++) g.lineTo(SX[qf[i]], SY[qf[i]])
          g.closePath()
        }
        g.stroke()
      }
      g.globalAlpha = 1
    }

    const scrivi = (i: number, el: HTMLElement | null | undefined, s: string) => {
      if (!el || ultimo[i] === s) return
      ultimo[i] = s; el.textContent = s
    }

    // a che punto è il salto della pietra i (0..1), -1 se ferma
    const salto = (i: number, t: number) => {
      if (fermo || t < PRONTA[i]) return -1
      const u = (performance.now() - tocchi[i]) / DUR_TOCCO
      return u >= 0 && u < 1 ? u : -1
    }

    const disegna = (t: number) => {
      if (!cols) return
      tDis = t
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left'

      const vv = fermo ? 1 : dolce(tratto(t, 0.46, 0.56))
      // ombre nelle sedi del velluto
      if (vv > 0.01) {
        g.globalAlpha = vv * 0.8
        for (let i = 0; i < 5; i++) { const s = sS[i] * 2.3; g.drawImage(ombra, sx[i] - s, sy[i] + sS[i] * 0.2 - s * 0.3, s * 2, s * 0.9) }
        g.globalAlpha = 1
      }

      // la pietra grande: entra, si taglia, gira, scende nella prima sede
      {
        const e = fermo ? 1 : dolce(tratto(t, 0, 0.11))
        const q = fermo ? 2 : (t - 0.13) / (0.43 - 0.13)
        const giro = dolce(tratto(t, 0.4, 0.58)), m = fermo ? 1 : dolce(tratto(t, 0.47, 0.585))
        const yaw = GEMME[0].giro - 1.2 * (1 - e) + 0.4 * tratto(t, 0.12, 0.44) + 1.9 * giro + 2.4 * Math.max(0, t - 0.585)
        const zoom = bS0 + (bS1 - bS0) * dolce(tratto(t, 0.22, 0.46))
        const X = bx + (sx[0] - bx) * m, Y = by + (1 - e) * H * (W < 820 ? 0.05 : 0.14) + (sy[0] - by) * m
        const S = zoom + (sS[0] - zoom) * m, tilt = 0.42 + 0.14 * m
        const u = salto(0, t)
        brilla = u > 0 ? Math.sin(Math.PI * u) : 0
        pietra(GEMME[0], 0, yaw + 2 * PI * dolce(Math.max(0, u)), tilt, X, Y - brilla * sS[0] * 0.9, S * (1 + 0.16 * brilla), e, Math.min(q, 2))
        brilla = 0
        scrivi(0, capT.current, tra(tra('', 'Pietra grezza', tratto(t, 0.06, 0.12), 3), 'Brillante rotondo', tratto(t, 0.3, 0.38), 5))
      }
      // le altre: la stessa scena, in piccolo e in fretta
      for (let i = 1; i < 5; i++) {
        const a = FIN[i]
        if (!fermo && t < a) continue
        const e = fermo ? 1 : dolce(tratto(t, a, a + 0.018))
        const q = fermo ? 2 : (t - a - 0.008) / (D_FIN - 0.02)
        const yaw = GEMME[i].giro - 0.8 * (1 - e) + 2.4 * (t - a)
        const u = salto(i, t)
        brilla = u > 0 ? Math.sin(Math.PI * u) : 0
        pietra(GEMME[i], i, yaw + 2 * PI * dolce(Math.max(0, u)), 0.56, sx[i], sy[i] + (1 - e) * sS[i] * 1.5 - brilla * sS[i] * 0.9, sS[i] * (1 + 0.16 * brilla), e, Math.min(q, 2))
        brilla = 0
      }
      // lo scarto: una riga per volta, un colore
      g.fillStyle = GRIGIO_S; g.globalAlpha = 0.8
      for (let r = 0; r < rows; r++) {
        if (!usata[r]) continue
        usata[r] = 0
        let s = '', a = -1, ult = -1
        for (let cc = 0, o = r * cols; cc < cols; cc++, o++) {
          const v = scarto[o]; if (!v) continue
          scarto[o] = 0
          if (a < 0) { a = cc; s = SCARTO[v] } else s += SP[cc - ult - 1] + SCARTO[v]
          ult = cc
        }
        if (s) g.fillText(s, a * cw, (r + 0.5) * ch)
      }
      g.globalAlpha = 1

      // i nomi: si decifrano quando la pietra è tagliata
      for (let i = 0; i < 5; i++) {
        const a = i === 0 ? 0.545 : FIN[i] + 0.035
        const v = fermo ? 1 : tratto(t, a, a + 0.05)
        const e = et.current[i]
        if (e) { const o = v > 0 ? '1' : '0'; if (e.style.opacity !== o) e.style.opacity = o }
        scrivi(1 + i * 2, etN.current[i], tra('', GEMME[i].nome, v, 7 + i))
        scrivi(2 + i * 2, etF.current[i], tra('', GEMME[i].forma, tratto(v, 0.3, 1), 13 + i))
      }
    }

    // si ridisegna solo se lo scorrimento ha spostato la scena di almeno un pixel e mezzo (agli estremi sempre)
    passo.current = (t: number) => {
      tt = t
      if (rafT || (Math.abs(t - tDis) * lung < 1.5 && t > 0 && t < 1)) return
      disegna(t)
    }

    // tocco su una pietra del vassoio: la riga intera è il bersaglio sul telefono, un cerchio largo altrove
    const anima = () => {
      rafT = 0
      disegna(tt)
      const ora = performance.now()
      if (vista) for (let i = 0; i < 5; i++) if (ora - tocchi[i] < DUR_TOCCO) { rafT = requestAnimationFrame(anima); break }
      if (!rafT) disegna(tt)
    }
    const tocca = (e: MouseEvent) => {
      if (fermo || !tel) return
      const R = sc.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top
      let scelta = -1, meglio = 1e9
      for (let i = 0; i < 5; i++) {
        if (tt < PRONTA[i]) continue
        const d = W < 820 ? (Math.abs(y - sy[i]) < passoRiga / 2 && x > 6 && x < W - 6 ? Math.abs(y - sy[i]) : 1e9)
          : (Math.hypot(x - sx[i], y - sy[i]) < Math.max(sS[i] * 1.8, 40) ? Math.hypot(x - sx[i], y - sy[i]) : 1e9)
        if (d < meglio) { meglio = d; scelta = i }
      }
      if (scelta < 0) return
      const ora = performance.now()
      if (ora - tocchi[scelta] < DUR_TOCCO * 0.6) return
      tocchi[scelta] = ora
      ref.current?.classList.add('fo-usato')
      if (!rafT) rafT = requestAnimationFrame(anima)
    }
    sc.addEventListener('click', tocca)

    // il ciclo del tocco si ferma fuori schermo
    const io = new IntersectionObserver(([x]) => { vista = x.isIntersecting })
    io.observe(sc)
    // le misure dipendono anche dall'altezza del titolo (il suo carattere arriva dopo): lo si osserva
    const ro = new ResizeObserver(misura)
    ro.observe(sc)
    if (intro.current) ro.observe(intro.current)
    document.fonts?.load('500 12px "JetBrains Mono"').then(() => { ultimo = []; misura() }, () => {})
    return () => { ro.disconnect(); io.disconnect(); passo.current = () => {}; sc.removeEventListener('click', tocca); cancelAnimationFrame(rafT) }
  }, [])

  return (
    <section ref={ref} className={`s-fonte${fermo ? ' fo-fermo' : ''}`} id="fonte" aria-labelledby="fonte-titolo">
      {fermo && (
        <div className="blocco fo-statico">
          <p className="eyebrow">Le pietre</p>
          <h2 id="fonte-titolo" className="h2">Alla fonte.</h2>
          <p className="lead">Il nuovo King le trova dove nascono. Nessun passaggio in mezzo.</p>
          <p className="lead">Soprattutto diamanti fancy. Anche smeraldi e spinelli. Ogni taglio, ogni misura.</p>
        </div>
      )}
      <div className="fo-scena" ref={scena} style={fermo ? undefined : { pointerEvents: 'none' }}>
        <div className="fo-velluto" ref={velluto} aria-hidden="true" />
        <canvas ref={tela} className="fo-tela" aria-hidden="true" />
        <p className="fo-cap" ref={cap} aria-hidden="true"><span ref={capT} /></p>
        {GEMME.map((gm, i) => (
          <div key={i} className="fo-et" ref={el => { et.current[i] = el }} style={{ '--g': gm.colore, opacity: 0 } as CSSProperties} aria-hidden="true">
            <b><span ref={el => { etN.current[i] = el }} /></b>
            <small ref={el => { etF.current[i] = el }} />
          </div>
        ))}
        {!fermo && <p className="fo-tocca" ref={invito} aria-hidden="true">Tocca una pietra</p>}
        <ul className="solo-lettori">{GEMME.map((gm, i) => <li key={i}>{gm.nome}, {gm.forma.toLowerCase()}</li>)}</ul>

        {!fermo && (
          <>
            <header className="fo-intro" ref={intro}>
              <p className="eyebrow">Le pietre</p>
              <h2 id="fonte-titolo" className="h-display fo-titolo">Alla fonte.</h2>
              <p className="lead fo-riga" style={{ '--i': 0 } as CSSProperties}>Il nuovo King le trova dove nascono.</p>
              <p className="lead fo-riga fo-oro" style={{ '--i': 1 } as CSSProperties}>Nessun passaggio in mezzo.</p>
            </header>
            <div className="fo-vass">
              <p className="eyebrow fo-w0">Sul velluto</p>
              <p className="fo-tit">{parole('Soprattutto diamanti fancy.', 0)}</p>
              <p className="fo-sotto">{parole('Anche smeraldi e spinelli.', 3)}<br />{parole('Ogni taglio, ogni misura.', 7)}</p>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
