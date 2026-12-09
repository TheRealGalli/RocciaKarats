import { tratto } from '../roccia'
import { nervature, type Griglia } from './Forma'

/* METALLI: ora vive dentro la scena di Forma (una sola scena ferma: il ciondolo appena creato resta dov'è
   e su di lui avvengono le colate). Questo file è il modulo della colata; il componente non rende più nulla.
   La colata: il nuovo metallo entra dall'anello e scende lungo la struttura, cella per cella (prima le più alte
   e più vicine), con un fronte incandescente: bianco, poi paglia, poi arancio, poi il colore del metallo che si
   raffredda. Dai bordi bassi cadono gocce di caratteri, sul fronte salta qualche scintilla, alla fine un bagliore.
   Tela: una fillText per riga e per colore; le celle si classificano una volta, a ogni passo si riclassificano. */

export type Metallo = { nome: string; riga: string; scuro: string; medio: string; chiaro: string }
export const METALLI: readonly Metallo[] = [
  { nome: 'Oro giallo', riga: 'Il classico. Il colore che l’oro ha sempre avuto.', scuro: '#7A5E1E', medio: '#B8913A', chiaro: '#E6C46A' },
  { nome: 'Oro bianco', riga: 'Freddo. Si fa da parte e lascia parlare la pietra.', scuro: '#6E757C', medio: '#AEB6BE', chiaro: '#EEF2F6' },
  { nome: 'Oro rosa', riga: 'Caldo sulla pelle. Un rosa appena, mai acceso.', scuro: '#7A4E42', medio: '#B47B68', chiaro: '#E7B4A0' },
  { nome: 'Platino', riga: 'Il più duro da lavorare. Pesa in mano, e resta com’è.', scuro: '#595D62', medio: '#8D9298', chiaro: '#C8CCD1' },
]
/** dentro la fase dei metalli (0..1): tre colate brevi, quattro riposi ampi */
export const COLATE = [[0.27, 0.37], [0.52, 0.62], [0.77, 0.87]] as const
export const SOSTE = [0.17, 0.445, 0.695, 0.95]
export const PIETRA = '#FFD23F', LUCE_P = '#FFF6D6'           // la pietra: il giallo del sito, il più vivo della scena
const RAMPA = '.:-=+*#%@'                                                // codici 10..18 della griglia di Forma
// gruppi di colore: 0..2 vecchio (scuro, medio, chiaro), 3..5 nuovo, 6..9 fronte (bianco → arancio → metallo), 10 pietra, 11 luce
const NB = 12, CALDI = ['#FFFBF0', '#FFD27A', '#FF9A3C']
const mescola = (a: string, b: string, k: number) => {
  const h = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16)
  let o = '#'
  for (let i = 0; i < 3; i++) o += Math.round(h(a, i) * (1 - k) + h(b, i) * k).toString(16).padStart(2, '0')
  return o
}
const TIEPIDO = METALLI.map(m => mescola('#E8813A', m.chiaro, 0.45))
/** le stesse alfe dei livelli 1..3 di Forma: il ciondolo finito e quello in oro giallo sono lo stesso disegno */
export const ALFA = [0.34, 0.55, 0.78, 0.34, 0.55, 0.78, 1, 1, 1, 1, 1, 1]
const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const N_GOCCE = 22, N_SCINTILLE = 10

/** stato da m (0..1 nella fase dei metalli): riposo su un metallo, o colata da → a con avanzamento p */
export const S = { da: 0, a: 0, p: 1 }
export function stato(m: number) {
  for (let j = 0; j < 3; j++) {
    const [x, y] = COLATE[j]
    if (m < x) { S.da = S.a = j; S.p = 1; return }
    if (m <= y) { S.da = j; S.a = j + 1; S.p = tratto(m, x, y); return }
  }
  S.da = S.a = 3; S.p = 1
}

/** la colata su una griglia già composta (ciondolo pieno, vista ferma). Nessuna allocazione per fotogramma. */
export function creaColata(cx: CanvasRenderingContext2D) {
  const alone = document.createElement('canvas'); alone.width = alone.height = 64
  { const a = alone.getContext('2d')!, gr = a.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,236,200,.9)'); gr.addColorStop(0.35, 'rgba(255,190,110,.35)'); gr.addColorStop(1, 'rgba(255,170,80,0)')
    a.fillStyle = gr; a.fillRect(0, 0, 64, 64) }
  let g: Griglia | null = null, cw = 6, ch = 10, Hs = 800
  let cel = new Int32Array(0), lev = new Uint8Array(0), chiave = new Float32Array(0), inizio = new Int32Array(0), nc = 0
  let kMin = 0, kMax = 1
  let gruppo = new Uint8Array(0), righe: string[][] = [], xs: Int16Array[] = []
  const mn = new Int16Array(NB), mx = new Int16Array(NB)
  const gocce = new Float32Array(N_GOCCE * 3), scint = new Float32Array(N_SCINTILLE * 2)
  let ng = 0, ns = 0, yGiu = 1e9

  /** yMax: fin dove possono cadere le gocce, in px della griglia (sotto ci sono le scritte) */
  const prepara = (gg: Griglia, H: number, yMax = 1e9) => {
    g = gg; cw = gg.cw; ch = gg.ch; Hs = H; yGiu = yMax
    const n = g.col * g.rig
    let conta = 0
    for (let i = 0; i < n; i++) if (g.l[i]) conta++
    cel = new Int32Array(conta); lev = new Uint8Array(conta); chiave = new Float32Array(conta); inizio = new Int32Array(g.rig + 1)
    let zMin = 1e9, zMax = -1e9
    for (let i = 0; i < n; i++) if (g.l[i] && g.l[i] < 6) { const z = g.z[i]; if (z < zMin) zMin = z; if (z > zMax) zMax = z }
    nc = 0; kMin = 1e9; kMax = -1e9
    for (let r = 0; r < g.rig; r++) {
      inizio[r] = nc
      for (let q = 0; q < g.col; q++) {
        const i = r * g.col + q, l = g.l[i]; if (!l) continue
        cel[nc] = i; lev[nc] = l
        const zN = zMax > zMin ? (g.z[i] - zMin) / (zMax - zMin) : 0.5
        const k = r + (1 - zN) * 2.4 + hash(i, 7) * 1.3
        chiave[nc] = k
        if (l < 6) { if (k < kMin) kMin = k; if (k > kMax) kMax = k }
        nc++
      }
    }
    inizio[g.rig] = nc
    gruppo = new Uint8Array(g.col).fill(255)
    righe = []; xs = []
    for (let b = 0; b < NB; b++) { righe.push(new Array<string>(g.rig).fill('')); xs.push(new Int16Array(g.rig)) }
    ng = 0
    for (let r = g.rig - 1; r >= 0 && ng < N_GOCCE; r--) for (let j = inizio[r]; j < inizio[r + 1] && ng < N_GOCCE; j++) {
      const i = cel[j]; if (lev[j] >= 6) continue
      if (r < g.rig - 1 && g.l[i + g.col]) continue
      if (hash(i, 3) > (r > g.rig * 0.6 ? 0.45 : 0.12)) continue
      gocce[ng * 3] = (i % g.col + 0.5) * cw; gocce[ng * 3 + 1] = (r + 1) * ch; gocce[ng * 3 + 2] = chiave[j]; ng++
    }
  }

  const fronte = (p: number) => kMin - 1.5 + (kMax - kMin + 11) * tratto(p, 0.04, 0.8)
  const pDi = (k: number) => 0.04 + 0.76 * (k + 1.5 - kMin + 1.5) / (kMax - kMin + 11)

  const componi = (F: number, p: number) => {
    const G = g!
    ns = 0
    const fase = Math.floor(p * 40)
    for (let r = 0; r < G.rig; r++) {
      mn.fill(-1); mx.fill(-1)
      for (let j = inizio[r]; j < inizio[r + 1]; j++) {
        const i = cel[j], q = i % G.col, l = lev[j]
        let b: number
        if (l >= 6) b = l === 6 ? 10 : 11
        else {
          const ll = l > 3 ? 3 : l, d = F - chiave[j]
          if (d < 0) b = ll - 1
          else if (d < 1) { b = 6; if (ns < N_SCINTILLE && hash(i, fase) < 0.05) { scint[ns * 2] = (q + 0.5) * cw; scint[ns * 2 + 1] = r * ch; ns++ } }
          else if (d < 2.6) b = 7
          else if (d < 5) b = 8
          else if (d < 8.5) b = 9
          else b = 2 + ll
        }
        gruppo[q] = b
        if (mn[b] < 0) mn[b] = q
        mx[b] = q
      }
      for (let b = 0; b < NB; b++) {
        if (mn[b] < 0) { righe[b][r] = ''; continue }
        let s = ''
        const base = r * G.col, pieno = b === 6 || b === 7
        for (let q = mn[b]; q <= mx[b]; q++) s += gruppo[q] === b && G.l[base + q] ? (pieno ? '@' : RAMPA[G.c[base + q] - 10] || '#') : ' '
        righe[b][r] = s; xs[b][r] = mn[b]
      }
      for (let j = inizio[r]; j < inizio[r + 1]; j++) gruppo[cel[j] % G.col] = 255
    }
  }

  /** nervature del metallo (dalla griglia: g.pieni), colorate sopra e sotto il fronte */
  const contorni = (gx: number, gy: number, colore: string, y0: number, y1: number) => {
    const G = g!
    if (!G.npz || y1 <= y0) return
    cx.save(); cx.beginPath(); cx.rect(0, y0, 1e5, y1 - y0); cx.clip()
    nervature(cx, G, gx, gy, colore)
    cx.restore()
  }

  /** disegna metallo da → a, colata a p. La tela è già pulita e la catena già tirata da chi chiama. */
  const quadro = (gx: number, gy: number, da: number, a: number, p: number) => {
    const G = g; if (!G) return
    const colata = da !== a && p < 1
    const F = colata ? fronte(p) : 1e9
    componi(F, p)
    const vec = METALLI[da], nuo = METALLI[a], W = G.col * cw, H = G.rig * ch
    const yF = gy + (F - 1.8) * ch
    if (colata) { contorni(gx, gy, nuo.chiaro, -1e5, yF); contorni(gx, gy, vec.chiaro, yF, 1e5) }
    else contorni(gx, gy, nuo.chiaro, -1e5, 1e5)
    for (let b = 0; b < NB; b++) {
      cx.fillStyle = b < 3 ? (b === 0 ? vec.scuro : b === 1 ? vec.medio : vec.chiaro)
        : b < 6 ? (b === 3 ? nuo.scuro : b === 4 ? nuo.medio : nuo.chiaro)
        : b < 9 ? CALDI[b - 6] : b === 9 ? TIEPIDO[a] : b === 10 ? PIETRA : LUCE_P
      cx.globalAlpha = ALFA[b]
      const R = righe[b], X = xs[b]
      for (let r = 0; r < G.rig; r++) if (R[r]) cx.fillText(R[r], gx + X[r] * cw, gy + r * ch)
    }
    cx.globalAlpha = 1
    if (colata) {
      cx.globalCompositeOperation = 'lighter'
      const fa = 0.5 * (1 - tratto(yF - gy + ch * 2, yGiu, yGiu + ch * 3))   // il bagliore del fronte si spegne prima delle scritte sotto
      if (yF > gy - ch && F < kMax + 3 && fa > 0.003) { cx.globalAlpha = fa; cx.drawImage(alone, gx - W * 0.05, yF - ch * 3, W * 1.1, ch * 6) }
      cx.globalAlpha = 0.9; cx.fillStyle = '#FFF0C8'
      for (let i = 0; i < ns; i++) {
        const hx = hash(i, Math.floor(p * 97)), hy = hash(i + 50, Math.floor(p * 89))
        cx.fillText(hy < 0.5 ? '*' : '·', gx + scint[i * 2] + (hx - 0.5) * cw * 4, gy + scint[i * 2 + 1] - hy * ch * 1.8)
      }
      for (let i = 0; i < ng; i++) {
        const caduta = (p - pDi(gocce[i * 3 + 2])) / 0.2
        if (caduta <= 0 || caduta >= 1) continue
        const yg = gocce[i * 3 + 1] + caduta * caduta * Hs * 0.22
        const sf = 1 - tratto(yg, yGiu - 2 * ch, yGiu)                 // le gocce si spengono prima delle scritte
        if (sf <= 0) continue
        cx.globalAlpha = (1 - caduta) * sf
        cx.fillStyle = caduta < 0.35 ? '#FFFFFF' : caduta < 0.7 ? '#FFBE5C' : TIEPIDO[a]
        cx.fillText(caduta < 0.2 ? '|' : caduta < 0.5 ? '\'' : '.', gx + gocce[i * 3], gy + yg)
      }
      const bg = Math.sin(Math.PI * tratto(p, 0.78, 1))
      if (bg > 0.01) { cx.globalAlpha = bg * 0.38; cx.drawImage(alone, gx - W * 0.15, gy - H * 0.05, W * 1.3, H * 1.1) }
      cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1
    }
  }
  /** colore della catena durante la colata: si scalda per prima, poi prende il nuovo colore */
  const coloreCatena = (da: number, a: number, p: number) => da === a || p >= 1 ? METALLI[a].medio : p < 0.06 ? METALLI[da].medio : p < 0.2 ? '#FFE2A8' : METALLI[a].medio
  return { prepara, quadro, coloreCatena }
}

/** la sezione dei metalli è stata fusa nella scena di Forma */
export default function Metalli() { return null }
