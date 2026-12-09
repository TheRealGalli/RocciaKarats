import { useEffect, useRef, type CSSProperties } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import { METALLI, SOSTE, S as SM, stato, creaColata, ALFA, PIETRA, LUCE_P } from './Metalli'
import './forma.css'

/* FORMA + METALLI: una sola scena ferma, il cuore del sito.
   Prima la pietra: un brillante grande, vero (tavola, corona, cintura, padiglione), reso in caratteri e linee.
   Poi la forma le cresce attorno a linee sottili, dura e da macchina: castone esagonale, sei artigli a doppio binario,
   dietro un telaio esagonale e un dodecagono legati da un traliccio di tiranti a X, tacche fresate, sei lame a punta
   su due strati sfalsati, una bail a staffa e una punta a lama sotto. Il ciondolo oscilla di lato senza voltarsi.
   Poi la stampa: un piano di strato sale, sotto di lui il metallo è pieno (oro giallo), sopra è ancora filo.
   Poi la catena scende e il ciondolo si ferma di fronte. Resta lì: cambia solo il testo, e sullo stesso disegno
   avvengono le colate dei quattro metalli (modulo in Metalli.tsx).
   Niente ciclo continuo: si ridisegna dentro il giro unico di useAvanza, quando cambia t, o in animazioni brevi. */

/* ---------------------------------------------------------------------------------------------
   Il ciondolo in 3D: segmenti (filo / metallo) e triangoli (la pietra).
   Unità: raggio della cintura della pietra = SP. Asse y in alto, z verso chi guarda. Il telaio sta nel piano
   z ≈ 0, appena dietro la cintura: davanti c'è solo la pietra con le punte delle griffe.
   --------------------------------------------------------------------------------------------- */
export const PERNO_Y = 3.87                               // dove la catena tocca la bail: perno dell'oscillazione
const YB = -4.25                                          // il punto più basso (la punta a lama)
const DUE_PI = Math.PI * 2
const SP = 1.25                                           // raggio della cintura della pietra
export const T_CASTONE = 0, T_RETE = 1, T_LAMA = 2, T_ANELLO = 3, T_CESTO = 4
/** s: segmenti (6 numeri), nas: nascita, tipo, sp: spessore della nervatura in unità (varia con continuità) */
export type Geo = { s: Float32Array; nas: Float32Array; tipo: Uint8Array; sp: Float32Array; n: number; tri: Float32Array; nt: number }

/* La montatura: nervature lisce e continue (curve di Bézier campionate fitte) che partono dalla pietra, si biforcano
   e si ricongiungono, lasciando finestre a goccia sempre più piccole verso l'esterno. Più spesse ai nodi, sottili a
   metà tratto. La pietra è tenuta da prolungamenti delle stesse nervature che le salgono sopra la corona.
   Simmetria solo bilaterale; la sagoma è una goccia tesa, più alta che larga, che finisce in una punta affusolata.
   Si calcola una volta sola, al montaggio della scena. */
export type V2 = [number, number]
export const bez = (a: V2, b: V2, c: V2, d: V2, u: number): V2 => {
  const m = 1 - u
  return [m * m * m * a[0] + 3 * m * m * u * b[0] + 3 * m * u * u * c[0] + u * u * u * d[0], m * m * m * a[1] + 3 * m * m * u * b[1] + 3 * m * u * u * c[1] + u * u * u * d[1]]
}
/** una catena di cubiche [a,b,c,d][], campionata fitta e uniforme in lunghezza (un punto ogni `passo` unità) */
export function traccia(pezzi: V2[][], passo = 0.03): V2[] {
  const fitto: V2[] = []
  for (const [a, b, c, d] of pezzi) for (let i = fitto.length ? 1 : 0; i <= 200; i++) fitto.push(bez(a, b, c, d, i / 200))
  const lun = [0]
  for (let i = 1; i < fitto.length; i++) lun.push(lun[i - 1] + Math.hypot(fitto[i][0] - fitto[i - 1][0], fitto[i][1] - fitto[i - 1][1]))
  const L = lun[lun.length - 1], n = Math.max(2, Math.ceil(L / passo)), out: V2[] = []
  for (let k = 0, j = 0; k <= n; k++) {
    const q = L * k / n
    while (j < lun.length - 2 && lun[j + 1] < q) j++
    const f = (q - lun[j]) / Math.max(1e-9, lun[j + 1] - lun[j])
    out.push([fitto[j][0] + (fitto[j + 1][0] - fitto[j][0]) * f, fitto[j][1] + (fitto[j + 1][1] - fitto[j][1]) * f])
  }
  return out
}
export const lungo = (p: V2[], f: number): V2 => { const x = f * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)), u = x - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * u, p[i][1] + (p[i + 1][1] - p[i][1]) * u] }
export const tangente = (p: V2[], f: number): V2 => { const i = Math.min(p.length - 2, Math.floor(f * (p.length - 1))), dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l] }
/** un ramo che si stacca da a e si innesta in b, partendo e arrivando quasi tangente alle due nervature (raccordo morbido) */
export function ramo(pa: V2[], fa: number, pb: V2[], fb: number, ta = 0.45, tb = 0.45, passo = 0.03): V2[] {
  const A = lungo(pa, fa), B = lungo(pb, fb), d = Math.hypot(B[0] - A[0], B[1] - A[1])
  let a = tangente(pa, fa), b = tangente(pb, fb)
  if (a[0] * (B[0] - A[0]) + a[1] * (B[1] - A[1]) < 0) a = [-a[0], -a[1]]
  if (b[0] * (B[0] - A[0]) + b[1] * (B[1] - A[1]) < 0) b = [-b[0], -b[1]]
  return traccia([[A, [A[0] + a[0] * d * ta, A[1] + a[1] * d * ta], [B[0] - b[0] * d * tb, B[1] - b[1] * d * tb], B]], passo)
}

export function ciondolo(): Geo {
  const s: number[] = [], nas: number[] = [], tipo: number[] = [], sp: number[] = []
  const zr = (x: number, y: number) => -0.06 - 0.05 * Math.abs(x) - 0.012 * Math.abs(y)   // il telaio si curva appena all'indietro
  type Nerv = { p: V2[]; n0: number; n1: number; k: number; z?: (f: number) => number; spF?: (f: number) => number }
  const nervi: Nerv[] = [], nodi: V2[] = []
  const metti = (p: V2[], n0: number, n1: number, k: number, extra: Partial<Nerv> = {}, nodo = true) => {
    nervi.push({ p, n0, n1, k, ...extra }); if (nodo) nodi.push(p[0], p[p.length - 1])
  }
  const spec = (p: V2[]): V2[] => p.map(q => [-q[0], q[1]])

  // V0 · la membrana attorno alla pietra: una goccia tonda in alto e appuntita in basso
  const v0 = traccia([[[0, 1.5], [0.86, 1.52], [1.52, 0.86], [1.5, -0.04]], [[1.5, -0.04], [1.47, -0.98], [0.72, -1.58], [0, -1.98]]])
  // V1 · la seconda nervatura: si apre larga e si richiude sotto la pietra
  const v1 = traccia([[[0, 2.34], [0.74, 2.3], [1.84, 1.36], [1.84, -0.1]], [[1.84, -0.1], [1.84, -1.62], [0.84, -2.68], [0, -3.2]]])
  // V2 · il profilo esterno: teso, si allunga in una punta affusolata
  const v2 = traccia([[[0, 2.64], [1.0, 2.7], [2.24, 1.84], [2.2, 0.2]], [[2.2, 0.2], [2.16, -1.6], [0.96, -3.0], [0, -4.25]]])
  // la bail: la stessa nervatura sale dal nodo in alto e si richiude ad anello
  const bail = traccia([[[0, 2.64], [0.16, 2.84], [0.44, 3.08], [0.4, 3.44]], [[0.4, 3.44], [0.37, 3.76], [0.16, 3.88], [0, 3.88]]])

  // fase A · la membrana e i suoi prolungamenti che salgono sulla corona e tengono la pietra
  for (const p of [v0, spec(v0)]) metti(p, 0, 0.26, T_CASTONE, { z: () => -0.03 })
  const presa = (f: number, lato: number, n0: number) => {
    const S = lungo(v0, f), r = Math.hypot(S[0], S[1]) || 1, ux = S[0] / r, uy = S[1] / r
    const E: V2 = [ux * 1.02, uy * 1.02], t = tangente(v0, f)
    const p = traccia([[S, [S[0] - ux * 0.18 + t[0] * 0.06, S[1] - uy * 0.18 + t[1] * 0.06], [E[0] + ux * 0.16, E[1] + uy * 0.16], E]], 0.02).map(q => [q[0] * lato, q[1]] as V2)
    metti(p, n0, n0 + 0.3, T_CASTONE, { z: f2 => -0.03 + 0.3 * Math.sin(Math.PI / 2 * f2), spF: f2 => 0.11 - 0.08 * f2 }, false)
  }
  for (const lato of [1, -1]) { presa(0.2, lato, 0.32); presa(0.5, lato, 0.4); presa(0.79, lato, 0.48) }
  presa(0, 1, 0.36); presa(1, 1, 0.52)

  // fase B · dal nodo in alto della membrana sale una costola fino al nodo della bail; dal nodo in basso fino a V1
  metti(traccia([[[0, 1.5], [0, 1.76], [0, 2.08], [0, 2.34]]]), 0, 0.08, T_RETE)
  metti(traccia([[[0, 2.34], [0, 2.44], [0, 2.54], [0, 2.64]]]), 0.36, 0.4, T_RETE)
  metti(traccia([[[0, -1.98], [0, -2.38], [0, -2.8], [0, -3.2]]]), 0.04, 0.22, T_RETE)
  for (const lato of [1, -1]) {
    const m = (p: V2[]) => lato > 0 ? p : spec(p)
    // rami interni: dalla membrana alla seconda nervatura (finestre grandi)
    metti(m(ramo(v0, 0.2, v1, 0.42, 0.75, 0.75)), 0.02, 0.16, T_RETE)
    metti(m(ramo(v0, 0.58, v1, 0.8, 0.75, 0.75)), 0.06, 0.2, T_RETE)
    metti(m(v1), 0.08, 0.42, T_RETE)
    // rami esterni: dalla seconda nervatura al profilo (finestre più piccole e più strette)
    const fo = [[0.08, 0.22], [0.3, 0.45], [0.5, 0.63], [0.67, 0.78], [0.82, 0.9]]
    fo.forEach(([a, b], i) => metti(m(ramo(v1, a, v2, b, 0.7, 0.7)), 0.4 + i * 0.02, 0.52 + i * 0.02, T_RETE))
    metti(m(v2), 0.44, 0.8, T_LAMA)
    // un filetto che corre dentro il profilo e gli si riunisce ai due capi: una feritoia lunga e sottile
    const fil: V2[] = []
    for (let i = 0; i <= 160; i++) {
      const f = 0.06 + 0.5 * i / 160, P = lungo(v2, f), t = tangente(v2, f), d = 0.15 * Math.pow(Math.sin(Math.PI * i / 160), 0.8)
      fil.push([P[0] - t[1] * d, P[1] + t[0] * d])                // normale verso l'interno (la curva gira in senso orario)
    }
    metti(m(fil), 0.62, 0.78, T_LAMA, { spF: () => 0.035 }, false)
    metti(m(bail), 0.8, 0.94, T_ANELLO)
  }

  // spessore: sottile a metà tratto, più spesso vicino ai nodi (raccordi morbidi)
  const T0 = 0.04, T1 = 0.15, SIG = 0.32
  const spessore = (q: V2) => { let mm = 0; for (const n of nodi) { const d = Math.hypot(q[0] - n[0], q[1] - n[1]); if (d < 1) mm = Math.max(mm, Math.exp(-(d / SIG) * (d / SIG))) } return T0 + (T1 - T0) * mm }
  for (const nv of nervi) {
    const p = nv.p, N = p.length - 1
    for (let i = 0; i < N; i++) {
      const f0 = i / N, f1 = (i + 1) / N, a = p[i], b = p[i + 1]
      s.push(a[0], a[1], nv.z ? nv.z(f0) : zr(a[0], a[1]), b[0], b[1], nv.z ? nv.z(f1) : zr(b[0], b[1]))
      nas.push(nv.n0 + (nv.n1 - nv.n0) * f0); tipo.push(nv.k)
      sp.push(nv.spF ? nv.spF((f0 + f1) / 2) : spessore([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))
    }
  }
  // la fase B deve chiudersi entro B = 1 (ogni segmento cresce in 0.16)
  for (let i = 0; i < nas.length; i++) if (tipo[i] !== T_CASTONE && tipo[i] !== T_CESTO) nas[i] *= 0.84 / 0.94
  return { s: new Float32Array(s), nas: new Float32Array(nas), tipo: new Uint8Array(tipo), sp: new Float32Array(sp), n: nas.length, tri: brillante(), nt: 48 }
}

/** Brillante rotondo semplificato: tavola ottagonale, 8 stelle e 16 facce di corona, 16 di padiglione. Tavola verso +z. */
function brillante() {
  const T: number[][] = [], Gd: number[][] = []
  for (let i = 0; i < 8; i++) { const a = (22.5 + 45 * i) * Math.PI / 180; T.push([0.56 * SP * Math.cos(a), 0.56 * SP * Math.sin(a), 0.33 * SP]) }
  for (let j = 0; j < 16; j++) { const a = 22.5 * j * Math.PI / 180; Gd.push([SP * Math.cos(a), SP * Math.sin(a), 0]) }
  const C = [0, 0, 0.33 * SP], K = [0, 0, -0.86 * SP], out: number[] = []
  const tri = (a: number[], b: number[], c: number[]) => out.push(...a, ...b, ...c)
  for (let i = 0; i < 8; i++) {
    const i1 = (i + 1) % 8, g = (j: number) => Gd[(j + 16) % 16]
    tri(C, T[i], T[i1])                                   // tavola
    tri(T[i], g(2 * i + 2), T[i1])                         // stella
    tri(T[i], g(2 * i), g(2 * i + 1)); tri(T[i], g(2 * i + 1), g(2 * i + 2))   // corona
  }
  for (let j = 0; j < 16; j++) tri(Gd[(j + 1) % 16], Gd[j], K)                 // padiglione
  return new Float32Array(out)
}

/* ---------------------------------------------------------------------------------------------
   Griglia di caratteri con profondità: proietta segmenti e triangoli, compone una stringa per riga e per colore.
   Livelli (colori): 1 metallo lontano, 2 metallo a metà, 3 metallo vicino, 4 strato appena stampato, 5 libero,
   6 pietra, 7 luce della pietra. Il filo ancora da stampare non va in griglia: sono linee vere (this.fili).
   --------------------------------------------------------------------------------------------- */
export const NL = 8
const TAB = '          ' + '.:-=+*#%@'               // 10..18 rampa del pieno
const PIENO = 10
const D_CAM = 16
const LUCE = [-0.42, 0.68, 0.6]
{ const l = Math.hypot(LUCE[0], LUCE[1], LUCE[2]); LUCE[0] /= l; LUCE[1] /= l; LUCE[2] /= l }

export class Griglia {
  col = 0; rig = 0; cw = 1; ch = 1
  z = new Float32Array(0); c = new Uint8Array(0); l = new Uint8Array(0)
  righe: string[][] = []; xs: Int16Array[] = []
  // vista
  cr = 1; sr = 0; cz = 1; sz = 0; cx = 1; sx = 0; s = 1; ox = 0; oy = 0; py = 0
  o = new Float32Array(3)                                  // ultimo punto proiettato: x, y (px della griglia), profondità
  private v = new Float32Array(9)

  dimensioni(col: number, rig: number, cw: number, ch: number) {
    this.col = col; this.rig = rig; this.cw = cw; this.ch = ch
    const n = col * rig
    this.z = new Float32Array(n); this.c = new Uint8Array(n); this.l = new Uint8Array(n)
    this.righe = []; this.xs = []
    for (let k = 0; k < NL; k++) { this.righe.push(new Array<string>(rig).fill('')); this.xs.push(new Int16Array(rig)) }
  }
  /** ry giro attorno all'asse, rx inclinazione della vista, rz oscillazione attorno al perno, s px per unità, (ox,oy) origine in px. */
  vista(ry: number, rx: number, rz: number, s: number, ox: number, oy: number, py: number) {
    this.cr = Math.cos(ry); this.sr = Math.sin(ry); this.cz = Math.cos(rz); this.sz = Math.sin(rz)
    this.cx = Math.cos(rx); this.sx = Math.sin(rx); this.s = s; this.ox = ox; this.oy = oy; this.py = py
  }
  /** porta un punto nello spazio della camera (senza prospettiva) dentro v[k..k+2] */
  private cam(x: number, y: number, z: number, k: number) {
    const x1 = x * this.cr + z * this.sr, z1 = -x * this.sr + z * this.cr
    const dy = y - this.py, x2 = x1 * this.cz - dy * this.sz, y2 = x1 * this.sz + dy * this.cz + this.py
    this.v[k] = x2; this.v[k + 1] = y2 * this.cx - z1 * this.sx; this.v[k + 2] = y2 * this.sx + z1 * this.cx
  }
  /** proietta un punto dell'oggetto: risultato in this.o */
  proietta(x: number, y: number, z: number) {
    this.cam(x, y, z, 0)
    const k = D_CAM / (D_CAM - this.v[2]) * this.s
    this.o[0] = this.ox + this.v[0] * k; this.o[1] = this.oy - this.v[1] * k; this.o[2] = this.v[2]
  }
  pulisci() { this.z.fill(-1e9); this.l.fill(0) }
  private metti(px: number, py: number, z: number, code: number, liv: number) {
    const q = Math.floor(px / this.cw), r = Math.floor(py / this.ch)
    if (q < 0 || r < 0 || q >= this.col || r >= this.rig) return
    const i = r * this.col + q
    if (z > this.z[i]) { this.z[i] = z; this.c[i] = code; this.l[i] = liv }
  }

  /** filo: segmenti ancora da stampare, come linee vere (x0,y0,x1,y1,z) in px della griglia; punte: dove cresce */
  fili = new Float32Array(0); nf = 0; punte = new Float32Array(0); np = 0
  private filo(X0: number, Y0: number, X1: number, Y1: number, z: number) {
    if (this.fili.length < (this.nf + 1) * 5) { const f = new Float32Array(Math.max(64, this.fili.length * 2)); f.set(this.fili); this.fili = f }
    const k = this.nf++ * 5; this.fili[k] = X0; this.fili[k + 1] = Y0; this.fili[k + 2] = X1; this.fili[k + 3] = Y1; this.fili[k + 4] = z
  }
  /** pieni: la parte già stampata, come nervature a linea (x0,y0,x1,y1,spessore in px) da tirare sotto i caratteri */
  pieni = new Float32Array(0); npz = 0
  private pieno(X0: number, Y0: number, X1: number, Y1: number, w: number) {
    if (this.pieni.length < (this.npz + 1) * 5) { const f = new Float32Array(Math.max(512, this.pieni.length * 2)); f.set(this.pieni); this.pieni = f }
    const k = this.npz++ * 5; this.pieni[k] = X0; this.pieni[k + 1] = Y0; this.pieni[k + 2] = X1; this.pieni[k + 3] = Y1; this.pieni[k + 4] = w
  }

  /** A, B: avanzamento delle fasi di crescita; L: quota dello strato (sotto è pieno, sopra è filo); punte: segna dove sta crescendo. */
  montatura(g: Geo, A: number, B: number, L: number, punte: boolean) {
    const S = g.s, cw = this.cw, ch = this.ch, v = this.v
    this.nf = 0; this.np = 0; this.npz = 0
    if (this.punte.length < g.n * 2) this.punte = new Float32Array(g.n * 2)
    for (let i = 0; i < g.n; i++) {
      const tp = g.tipo[i], nas = g.nas[i]
      const f = tp === T_CASTONE || tp === T_CESTO ? lim((A - nas) / 0.16) : lim((B - nas) / 0.16)
      if (f <= 0) continue
      const k = i * 6, ax = S[k], ay = S[k + 1], az = S[k + 2]
      const bx = ax + (S[k + 3] - ax) * f, by = ay + (S[k + 4] - ay) * f, bz = az + (S[k + 5] - az) * f
      this.cam(ax, ay, az, 0); this.cam(bx, by, bz, 3)
      const ka = D_CAM / (D_CAM - v[2]) * this.s, kb = D_CAM / (D_CAM - v[5]) * this.s
      const X0 = this.ox + v[0] * ka, Y0 = this.oy - v[1] * ka, X1 = this.ox + v[3] * kb, Y1 = this.oy - v[4] * kb
      if (punte && f < 1 && nas + 0.16 > B - 0.001 && (i & 3) === 0) { this.punte[this.np * 2] = X1; this.punte[this.np * 2 + 1] = Y1; this.np++ }
      const wpx = g.sp[i] * (ka + kb) / 2                                         // spessore della nervatura in px
      // parte ancora in filo: quella sopra lo strato
      const sa = ay < L, sb = by < L, linee = tp !== T_CESTO
      if (!sa || !sb) {
        if (!sa && !sb) this.filo(X0, Y0, X1, Y1, (v[2] + v[5]) / 2)
        else {
          const u = (L - ay) / (by - ay), cz = v[2] + (v[5] - v[2]) * u, kk = D_CAM / (D_CAM - cz) * this.s
          const XL = this.ox + (v[0] + (v[3] - v[0]) * u) * kk, YL = this.oy - (v[1] + (v[4] - v[1]) * u) * kk
          if (sa) { this.filo(XL, YL, X1, Y1, (cz + v[5]) / 2); if (linee) this.pieno(X0, Y0, XL, YL, wpx) }
          else { this.filo(X0, Y0, XL, YL, (v[2] + cz) / 2); if (linee) this.pieno(XL, YL, X1, Y1, wpx) }
        }
        if (!sa && !sb) continue
      } else if (linee) this.pieno(X0, Y0, X1, Y1, wpx)
      // parte piena: caratteri ombreggiati come un tubo, più scuri quanto più sono lontani
      const dX = X1 - X0, dY = Y1 - Y0
      const n = Math.ceil(Math.max(Math.abs(dX) / cw, Math.abs(dY) / ch) * 1.3) + 1
      // nervature spesse: più caratteri di traverso, lungo la normale sullo schermo
      const dL = Math.hypot(dX, dY) || 1, nX = -dY / dL, nY = dX / dL, passoN = Math.min(cw, ch) * 0.95
      const lati = Math.floor(wpx / (passoN * 1.6))
      const lx = v[3] - v[0], ly = v[4] - v[1], lz = v[5] - v[2], ll = Math.hypot(lx, ly, lz) || 1
      const dl = (lx * LUCE[0] + ly * LUCE[1] + lz * LUCE[2]) / ll, lp = Math.sqrt(Math.max(0, 1 - dl * dl))
      const presa = tp === T_CASTONE ? 2.6 : 0                                  // castone e griffe stanno sopra la pietra
      const vivo = tp === T_CASTONE ? 0.3 : tp === T_ANELLO ? 0.12 : 0             // griffe e bail un poco più chiare
      for (let j = 0; j < n; j++) {
        const u = n > 1 ? j / (n - 1) : 0, yo = ay + (by - ay) * u
        if (yo >= L) continue
        const cz = v[2] + (v[5] - v[2]) * u, kk = D_CAM / (D_CAM - cz) * this.s
        const X = this.ox + (v[0] + (v[3] - v[0]) * u) * kk, Y = this.oy - (v[1] + (v[4] - v[1]) * u) * kk
        // luce da tubo: più chiaro dove il filo corre di traverso alla luce; più scuro quanto più è lontano
        const p = lim((cz + 3) / 6), b = lim(0.42 + 0.3 * lp + 0.6 * (p - 0.47) + vivo)
        const liv = L - yo < 0.15 ? 4 : b > 0.64 ? 3 : b > 0.5 ? 2 : 1
        this.metti(X, Y, cz + presa, PIENO + Math.round(b * 8), liv)
        for (let q = 1; q <= lati; q++) {
          this.metti(X + nX * passoN * q, Y + nY * passoN * q, cz + presa - 0.01, PIENO + Math.round(b * 7), liv)
          this.metti(X - nX * passoN * q, Y - nY * passoN * q, cz + presa - 0.01, PIENO + Math.round(b * 7), liv)
        }
      }
    }
  }

  /** la pietra: facce piene, quelle che prendono luce si accendono; lampo cambia con la rotazione */
  spigoli = new Float32Array(48 * 3 * 4); ns = 0
  pietra(g: Geo, lampo: number) {
    const T = g.tri, v = this.v, cw = this.cw, ch = this.ch, E = this.spigoli
    this.ns = 0
    for (let t = 0; t < g.nt; t++) {
      const k = t * 9
      this.cam(T[k], T[k + 1], T[k + 2], 0); this.cam(T[k + 3], T[k + 4], T[k + 5], 3); this.cam(T[k + 6], T[k + 7], T[k + 8], 6)
      const ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2]
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl
      if (nz < 0.04) continue                                                   // faccia girata: la pietra è convessa
      const dif = Math.max(0, nx * LUCE[0] + ny * LUCE[1] + nz * LUCE[2])
      const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1
      const spe = Math.pow(Math.max(0, rx * LUCE[0] + ry * LUCE[1] + rz * LUCE[2]), 14)
      const fuoco = Math.pow(Math.max(0, Math.cos(lampo * 2.6 + t * 1.93)), 26) * 0.9
      const b = lim(0.5 + 0.45 * dif + spe + fuoco * 0.5)
      const liv = spe + fuoco > 0.6 ? 7 : 6, code = PIENO + Math.round(b * 8)
      // proiezione dei tre vertici
      let X0 = 0, Y0 = 0, X1 = 0, Y1 = 0, X2 = 0, Y2 = 0
      for (let q = 0; q < 3; q++) {
        const kk = D_CAM / (D_CAM - v[q * 3 + 2]) * this.s, X = this.ox + v[q * 3] * kk, Y = this.oy - v[q * 3 + 1] * kk
        if (q === 0) { X0 = X; Y0 = Y } else if (q === 1) { X1 = X; Y1 = Y } else { X2 = X; Y2 = Y }
      }
      const area = (X1 - X0) * (Y2 - Y0) - (X2 - X0) * (Y1 - Y0)
      if (Math.abs(area) < 1e-3) continue
      if (this.ns + 3 <= 144) {                                                 // spigoli delle facce visibili, per le linee sottili
        let e = this.ns * 4
        E[e++] = X0; E[e++] = Y0; E[e++] = X1; E[e++] = Y1; E[e++] = X1; E[e++] = Y1; E[e++] = X2; E[e++] = Y2; E[e++] = X2; E[e++] = Y2; E[e++] = X0; E[e++] = Y0
        this.ns += 3
      }
      const c0 = Math.max(0, Math.floor(Math.min(X0, X1, X2) / cw)), c1 = Math.min(this.col - 1, Math.floor(Math.max(X0, X1, X2) / cw))
      const r0 = Math.max(0, Math.floor(Math.min(Y0, Y1, Y2) / ch)), r1 = Math.min(this.rig - 1, Math.floor(Math.max(Y0, Y1, Y2) / ch))
      for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
        const px = (q + 0.5) * cw, py = (r + 0.5) * ch
        const w0 = ((X1 - px) * (Y2 - py) - (X2 - px) * (Y1 - py)) / area
        const w1 = ((X2 - px) * (Y0 - py) - (X0 - px) * (Y2 - py)) / area
        const w2 = 1 - w0 - w1
        if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue
        const zz = w0 * v[2] + w1 * v[5] + w2 * v[8] + 2.5                     // la pietra sta davanti alla gabbia
        const i = r * this.col + q
        if (zz > this.z[i]) { this.z[i] = zz; this.c[i] = code; this.l[i] = liv }
      }
    }
  }

  /** una stringa per riga e per livello, tagliata ai bordi occupati */
  componi() {
    const col = this.col, L = this.l, C = this.c
    for (let r = 0; r < this.rig; r++) {
      const base = r * col
      for (let lv = 1; lv < NL; lv++) {
        let a = -1, b = -1
        for (let q = 0; q < col; q++) if (L[base + q] === lv) { if (a < 0) a = q; b = q }
        if (a < 0) { this.righe[lv][r] = ''; continue }
        let s = ''
        for (let q = a; q <= b; q++) s += L[base + q] === lv ? TAB[C[base + q]] : ' '
        this.righe[lv][r] = s; this.xs[lv][r] = a
      }
    }
  }
  /** disegna i livelli indicati dalla maschera di bit; (x0,y0) = angolo della griglia sulla tela */
  stampa(cx: CanvasRenderingContext2D, x0: number, y0: number, colori: readonly string[], alfe: readonly number[], maschera = 0xfe) {
    for (let lv = 1; lv < NL; lv++) {
      if (!(maschera & (1 << lv)) || alfe[lv] <= 0) continue
      cx.fillStyle = colori[lv]; cx.globalAlpha = alfe[lv]
      const R = this.righe[lv], X = this.xs[lv]
      for (let r = 0; r < this.rig; r++) if (R[r]) cx.fillText(R[r], x0 + X[r] * this.cw, y0 + r * this.ch)
    }
    cx.globalAlpha = 1
  }
}

/** sceglie il corpo dei caratteri più piccolo che sta sotto il tetto di celle; cw è l'avanzamento vero del font */
export function corpo(cx: CanvasRenderingContext2D, w: number, h: number, max: number, minimo: number) {
  let f = Math.max(minimo, Math.sqrt((w * h) / (0.6 * 1.18 * max))), font = '', cw = 6, ch = 10
  for (let giri = 0; giri < 60; giri++) {
    font = `500 ${f.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
    cx.font = font; cw = cx.measureText('M').width || f * 0.6; ch = f * 1.18
    if (Math.floor(w / cw) * Math.floor(h / ch) <= max) break
    f *= 1.04
  }
  return { font, cw, ch, col: Math.max(1, Math.floor(w / cw)), rig: Math.max(1, Math.floor(h / ch)) }
}


/* ---------------------------------------------------------------------------------------------
   La scena: t da 0 a K costruisce il ciondolo, da K a 1 i metalli sullo stesso disegno
   --------------------------------------------------------------------------------------------- */
const K = 0.62
const COLORI = ['', METALLI[0].scuro, METALLI[0].medio, METALLI[0].chiaro, '#FFD23F', '#FFD23F', PIETRA, LUCE_P] as const
const ALFE = [0, ALFA[0], ALFA[1], ALFA[2], 1, 1, 1, 1]
const RX_FINE = 0.14                                      // inclinazione finale: la tavola appena verso l'alto
const DURATA = fermo ? 1100 : 1700                        // colata a tempo, dai tasti e dal gesto (ms)
const NOMI = ['--a1', '--o1', '--a2', '--o2', '--a3', '--a4', '--st', '--cb', '--o3', '--mv', '--gv'] as const
const F = new Float32Array(NOMI.length)
function fasi(tf: number, tm: number) {
  F[0] = tratto(tf, 0, 0.07); F[1] = 1 - tratto(tf, 0.235, 0.28)
  F[2] = tratto(tf, 0.29, 0.42); F[3] = 1 - tratto(tf, 0.765, 0.8)
  F[4] = tratto(tf, 0.83, 0.9); F[5] = tratto(tf, 0.905, 0.975)
  F[6] = tratto(tf, 0.46, 0.8); F[7] = tratto(tf, 0.43, 0.47) * (1 - tratto(tf, 0.82, 0.86))
  F[8] = 1 - tratto(tm, 0, 0.045); F[9] = tratto(tm, 0.055, 0.12)
  F[10] = tratto(tf, 0.03, 0.09) * (1 - tratto(tf, 0.8, 0.88))
}
const stretto = matchMedia('(max-width: 820px)')
const LIVELLI = ['.fm-uno', '.fm-due', '.fm-tre', '.fm-conta', '.fm-invito--gira', '.fm-mt-testa', '.fm-mt-nomi', '.fm-invito--metallo']
const vedi = (el: HTMLElement | null, si: boolean) => { if (el && (el.style.display === 'none') === si) el.style.display = si ? '' : 'none' }

export default function Forma() {
  const ref = useRef<HTMLElement>(null), scena = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null)
  const nomi = useRef<(HTMLDivElement | null)[]>([]), tasti = useRef<(HTMLButtonElement | null)[]>([])
  const passo = useRef<(t: number) => void>(() => {})
  const mostra = useRef<(k: number) => void>(() => {})
  const cache = useRef(new Float32Array(NOMI.length).fill(-9))
  const mtOn = useRef(fermo)
  const livelli = useRef<(HTMLElement | null)[] | null>(null)

  useAvanza(ref, 'scena', (t, el) => {
    if (fermo) return
    fasi(lim(t / K), lim((t - K) / (1 - K)))
    const s = el.style, k = cache.current
    for (let i = 0; i < NOMI.length; i++) {
      const v = F[i]
      if (Math.abs(v - k[i]) > 0.0015 || (v !== k[i] && (v === 0 || v === 1))) { k[i] = v; s.setProperty(NOMI[i], v.toFixed(3)) }
    }
    const on = F[9] > 0.02
    if (on !== mtOn.current) { mtOn.current = on; el.classList.toggle('fm-mt-on', on) }
    // i testi a opacità zero escono dal disegno (display none): il browser non ne ricalcola gli stili a ogni fotogramma
    let L = livelli.current
    if (!L) L = livelli.current = LIVELLI.map(q => el.querySelector(q) as HTMLElement | null)
    vedi(L[0], F[0] > 0 && F[1] > 0); vedi(L[1], F[2] > 0 && F[3] > 0); vedi(L[2], F[4] > 0 && F[8] > 0)
    vedi(L[3], F[7] > 0); vedi(L[4], F[10] > 0); vedi(L[5], F[9] > 0); vedi(L[6], F[9] > 0); vedi(L[7], F[9] > 0)
    passo.current(t)
  })

  useEffect(() => {
    const sez = ref.current!, sc = scena.current!, c = tela.current!, cx = c.getContext('2d')!
    const geo = ciondolo(), g = new Griglia(), gm = new Griglia(), colata = creaColata(cx)
    const ellisse = new Float32Array(64 * 3)
    let Ws = 0, Hs = 0, dpr = 1, gx = 0, gy = 0, s = 1, font = '', tt = fermo ? 1 : 0, passoCatena = 13, apertura = 0, telefono = false
    let fontMesso = '', testoY = 1e9
    let giro = 0                                            // rotazione data dal dito (radianti), solo mentre si costruisce
    let attuale = -1, anim = 0, aDa = 0, aA = 0, aT0 = 0, tMira = 0, uDa = -1, uA = -1, uP = -1
    const scorda = () => { uDa = -1 }                          // il prossimo quadro dei metalli si ridisegna comunque
    const cacheN = new Float32Array(4 * 6).fill(-9)

    const misura = () => {
      Ws = sc.clientWidth; Hs = sc.clientHeight
      if (!Ws || !Hs) return
      telefono = Ws < 820 || tocco
      dpr = Math.min(devicePixelRatio || 1, telefono ? 1.25 : 1.5)        // telefono: tela meno densa, stesso disegno
      c.width = Math.round(Ws * dpr); c.height = Math.round(Hs * dpr); fontMesso = ''
      // riquadro del ciondolo: in alto +4.25 unità (sopra la bail), in basso −4.95 (sotto la goccia)
      let alto: number, h: number, centro: number
      let w: number
      const corto = Ws < 820 && Ws / Hs > 0.55                // schermo corto: testi più su (vedi .fm-corto nel CSS)
      sez.classList.toggle('fm-corto', corto)
      testoY = Ws < 820 ? Hs * (corto ? 0.57 : 0.61) : 1e9
      if (telefono && Ws < 820) {                            // telefono: il ciondolo più grande possibile sopra il testo
        // la punta resta sopra l'invito «Trascina di lato» (24px sopra i testi), con un poco d'aria
        const fondoP = Math.min(0.585, (testoY - 36) / Hs / 0.988)
        alto = 51 + Hs * 0.03; h = Hs * fondoP - alto; centro = Ws / 2
        s = Math.min(h / 8.6, (Ws - 12) / 6.3); w = Math.min(8.6 * s, Ws - 4)
      } else {
        alto = 51 + Math.max(60, Hs * 0.11); h = Hs - alto - 20; centro = Ws * (Ws < 1100 ? 0.66 : 0.64)
        s = h / 9.2; w = 8.6 * s
        if (w > Ws - 12) { w = Ws - 12; s = Math.min(s, w / 8.6) }
      }
      const m = corpo(cx, w, h, telefono ? 3400 : 9000, telefono ? 10 : 8.5)
      font = m.font
      g.dimensioni(m.col, m.rig, m.cw, m.ch); gm.dimensioni(m.col, m.rig, m.cw, m.ch)
      gx = Math.round(centro - (m.col * m.cw) / 2); gy = Math.round(alto)
      passoCatena = telefono ? 10 : 13
      apertura = telefono ? Ws * 0.34 : Math.min(Ws * 0.2, 420)
      // il ciondolo finito, fermo di fronte: la griglia delle colate (identica all'ultimo fotogramma della costruzione)
      gm.vista(0, RX_FINE, 0, s, (m.col * m.cw) / 2, 4.25 * s, PERNO_Y)
      gm.pulisci(); gm.montatura(geo, 1, 1, 99, false); gm.pietra(geo, 0)
      colata.prepara(gm, Hs, testoY - 46 - gy)
      scorda()
      ridisegna()
    }

    // --- la catena: scende da sinistra, passa nella bail, risale a destra
    const catena = (q: number, G: Griglia, colore: string) => {
      G.proietta(0, PERNO_Y, 0)
      const bx = gx + G.o[0], by = gy + G.o[1]
      const lx = bx - apertura, rxx = bx + apertura, ly = -16
      const l1 = Math.hypot(bx - lx, by - ly), tot = l1 * 2, fino = q * tot
      cx.lineWidth = 1.15; cx.strokeStyle = colore; cx.globalAlpha = 0.85
      cx.beginPath()
      const nM = Math.floor(fino / passoCatena)
      for (let k = 0; k <= nM; k++) {
        const d = k * passoCatena
        const primo = d < l1, u = primo ? d / l1 : (d - l1) / l1
        const x = primo ? lx + (bx - lx) * u : bx + (rxx - bx) * u, y = primo ? ly + (by - ly) * u : by + (ly - by) * u
        const ang = primo ? Math.atan2(by - ly, bx - lx) : Math.atan2(ly - by, rxx - bx)
        const ca = Math.cos(ang), sa = Math.sin(ang), h = passoCatena * 0.62
        if (k % 2) { cx.moveTo(x - ca * h, y - sa * h); cx.lineTo(x + ca * h, y + sa * h) }
        else { cx.moveTo(x + ca * h, y + sa * h); cx.ellipse(x, y, h, passoCatena * 0.3, ang, 0, DUE_PI) }
      }
      cx.stroke()
      if (q < 1) {
        const d = nM * passoCatena, primo = d < l1, u = primo ? d / l1 : (d - l1) / l1
        const x = primo ? lx + (bx - lx) * u : bx + (rxx - bx) * u, y = primo ? ly + (by - ly) * u : by + (ly - by) * u
        cx.fillStyle = '#FFD23F'; cx.globalAlpha = 1; cx.fillRect(x - 2, y - 2, 4, 4)
      }
      cx.globalAlpha = 1
    }
    const linee = (G: Griglia, colore: string) => nervature(cx, G, gx, gy, colore)
    const spigoli = (G: Griglia) => {
      if (!G.ns) return
      cx.strokeStyle = '#FFE58A'; cx.lineWidth = 0.9; cx.globalAlpha = 0.75
      cx.beginPath()
      for (let i = 0; i < G.ns; i++) { const k = i * 4; cx.moveTo(gx + G.spigoli[k], gy + G.spigoli[k + 1]); cx.lineTo(gx + G.spigoli[k + 2], gy + G.spigoli[k + 3]) }
      cx.stroke(); cx.globalAlpha = 1
    }
    const pulisci = () => {
      cx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cx.clearRect(0, 0, Ws, Hs)
      // il font si assegna solo quando cambia: ogni assegnazione obbliga il browser a ricalcolare gli stili della pagina
      if (fontMesso !== font) { cx.font = font; fontMesso = font }
      cx.textBaseline = 'top'; cx.textAlign = 'left'
    }

    // --- la costruzione (tf 0..1)
    const costruisci = (tf: number) => {
      const A = tratto(tf, 0.09, 0.24), B = tratto(tf, 0.24, 0.47), lp = tratto(tf, 0.46, 0.8)
      const L = lp <= 0 ? -99 : lp >= 1 ? 99 : YB - 0.6 + (PERNO_Y + 0.15 - (YB - 0.6)) * lp
      // oscilla di lato senza mai voltarsi; alla fine si ferma di fronte
      const u = tratto(tf, 0, 0.9)
      const ry = 0.85 * Math.sin(DUE_PI * 1.5 * u) * Math.sin(Math.PI * u) + giro * (1 - dolce(tratto(tf, 0.8, 0.93)))
      const rx = 0.24 - (0.24 - RX_FINE) * dolce(tratto(tf, 0.8, 0.92))
      const pO = tratto(tf, 0.895, 1)
      const rz = 0.075 * Math.exp(-4.2 * pO) * Math.sin(11 * pO) * (1 - tratto(pO, 0.75, 1))
      const q = tratto(tf, 0.8, 0.9)
      g.vista(ry, rx, rz, s, (g.col * g.cw) / 2, 4.25 * s, PERNO_Y)
      g.pulisci()
      g.montatura(geo, A, B, L, true)
      g.pietra(geo, ry)
      g.componi()
      pulisci()
      const vivo = lp > 0 && lp < 1
      if (vivo) {
        for (let i = 0; i < 64; i++) {
          const a = i / 64 * DUE_PI
          g.proietta(3.25 * Math.cos(a), L, 3.25 * Math.sin(a))
          ellisse[i * 3] = gx + g.o[0]; ellisse[i * 3 + 1] = gy + g.o[1]; ellisse[i * 3 + 2] = g.o[2]
        }
        pianoStrato(false, lim(lp * 12) * lim((1 - lp) * 12))
      }
      // il filo ancora da stampare: linee sottili (dietro più tenui), mai sopra la pietra
      cx.save(); cx.beginPath(); cx.rect(0, 0, Ws, Hs)
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * DUE_PI
        g.proietta(SP * Math.cos(a), SP * Math.sin(a), 0)
        if (i) cx.lineTo(gx + g.o[0], gy + g.o[1]); else cx.moveTo(gx + g.o[0], gy + g.o[1])
      }
      cx.closePath(); cx.clip('evenodd')
      if (g.nf) {
        cx.lineWidth = 0.9; cx.strokeStyle = '#CFC6BC'
        for (let pass = 0; pass < 2; pass++) {
          cx.globalAlpha = pass ? 0.62 : 0.2
          cx.beginPath()
          let ex = NaN, ey = NaN                               // i tratti contigui diventano un solo tracciato
          for (let i = 0; i < g.nf; i++) {
            const k = i * 5
            if ((g.fili[k + 4] > -0.6) !== (pass === 1)) { ex = NaN; continue }
            const x0 = gx + g.fili[k], y0 = gy + g.fili[k + 1]
            if (!(Math.abs(x0 - ex) < 0.02 && Math.abs(y0 - ey) < 0.02)) cx.moveTo(x0, y0)
            ex = gx + g.fili[k + 2]; ey = gy + g.fili[k + 3]; cx.lineTo(ex, ey)
          }
          cx.stroke()
        }
        cx.globalAlpha = 1
      }
      linee(g, COLORI[3])
      cx.restore()
      g.stampa(cx, gx, gy, COLORI, ALFE)
      spigoli(g)
      if (g.np) {
        cx.fillStyle = '#FFD23F'
        for (let i = 0; i < g.np; i++) cx.fillRect(gx + g.punte[i * 2] - 1.5, gy + g.punte[i * 2 + 1] - 1.5, 3, 3)
      }
      if (vivo) pianoStrato(true, lim(lp * 12) * lim((1 - lp) * 12))
      if (q > 0) catena(q, g, METALLI[0].medio)
      nomiStato(0, 0, 1)
    }
    const pianoStrato = (davanti: boolean, a: number) => {
      // sul telefono il piano, appena nato in fondo al ciondolo, non deve passare sulle scritte: compare salendo
      let yMax = -1e9
      for (let i = 0; i < 64; i++) if (ellisse[i * 3 + 1] > yMax) yMax = ellisse[i * 3 + 1]
      a *= 1 - tratto(yMax, testoY - 26, testoY - 6)
      if (a <= 0.003) return
      cx.strokeStyle = '#FFD23F'; cx.lineWidth = davanti ? 1.25 : 1
      cx.globalAlpha = a * (davanti ? 0.85 : 0.22)
      cx.setLineDash(davanti ? NIENTE : TRATTI)
      cx.beginPath()
      for (let i = 0; i < 64; i++) {
        const j = (i + 1) % 64, zm = ellisse[i * 3 + 2] + ellisse[j * 3 + 2]
        if ((zm > 0) !== davanti) continue
        cx.moveTo(ellisse[i * 3], ellisse[i * 3 + 1]); cx.lineTo(ellisse[j * 3], ellisse[j * 3 + 1])
      }
      cx.stroke(); cx.setLineDash(NIENTE); cx.globalAlpha = 1
    }

    // --- i metalli, sul ciondolo finito
    const quadro = (da: number, a: number, p: number) => {
      if (!gm.col) return
      if (da === uDa && a === uA && Math.abs(p - uP) < 0.00005) return
      uDa = da; uA = a; uP = p
      pulisci()
      catena(1, gm, colata.coloreCatena(da, a, p))
      colata.quadro(gx, gy, da, a, p)
      spigoli(gm)
      nomiStato(da, a, da !== a && p < 1 ? p : 1)
    }

    // --- nomi e righe: variabili CSS scritte solo quando cambiano
    const metti = (j: number, k: number, nome: string, v: number) => {
      const i = j * 6 + k
      if (Math.abs(v - cacheN[i]) < 0.002 && !(v !== cacheN[i] && (v === 0 || v === 1))) return
      cacheN[i] = v; nomi.current[j]?.style.setProperty(nome, v.toFixed(3))
    }
    const nomiStato = (da: number, a: number, p: number) => {
      for (let j = 0; j < 4; j++) {
        let taglio = 1, giu = 0, caldo = 0, orlo = 0, vis = 0, riga = 0
        if (da === a ? j === a : false) { taglio = 0; vis = 1; riga = 1 }
        else if (j === da) {                                   // il vecchio cola via: si svuota dall'alto e scivola giù
          const d = dolce(tratto(p, 0.06, 0.46))
          taglio = d; giu = d * 0.35; orlo = Math.sin(Math.PI * d) * (1 - tratto(d, 0.6, 0.9)); vis = d < 1 ? 1 : 0; riga = 1 - tratto(p, 0.04, 0.2)
        } else if (j === a) {                                  // il nuovo si solidifica dal basso, bianco caldo che si raffredda
          const s2 = dolce(tratto(p, 0.52, 0.9))
          taglio = 1 - s2; caldo = 1 - tratto(p, 0.62, 1); orlo = s2 > 0 && s2 < 1 ? Math.min(1, (1 - s2) * 6) : 0; vis = s2 > 0 ? 1 : 0
          riga = tratto(p, 0.74, 0.92)
        }
        metti(j, 0, '--cut', taglio); metti(j, 1, '--drop', giu); metti(j, 2, '--hot', caldo)
        metti(j, 3, '--edge', orlo); metti(j, 4, '--vis', vis); metti(j, 5, '--rv', riga)
      }
      const k = p > 0.5 ? a : da
      if (k !== attuale) {
        attuale = k
        tasti.current.forEach((b, i) => b?.setAttribute('aria-pressed', i === k ? 'true' : 'false'))
      }
    }

    const disegna = (t: number) => {
      if (!g.col) return
      if (!fermo && t < K) { scorda(); costruisci(t / K); return }
      if (fermo) { const k = attuale < 0 ? 0 : attuale; quadro(k, k, 1); return }
      stato((t - K) / (1 - K)); quadro(SM.da, SM.a, SM.p)
    }
    const ridisegna = () => { if (!anim) disegna(tt) }

    // --- colata a tempo (tasti e gesto): una sola per tocco; lo scorrimento salta al riposo del metallo scelto
    const corri = (ora: number) => {
      const p = Math.min(1, (ora - aT0) / DURATA)
      scorda()
      quadro(aDa, aA, p)
      if (p < 1) anim = requestAnimationFrame(corri)
      else { anim = 0; scorda(); disegna(fermo ? 1 : tt) }
    }
    passo.current = (t: number) => {
      tt = t
      if (anim) {                                              // la colata a tempo comanda finché lo scorrimento resta lì
        if (Math.abs(t - tMira) < 0.02) return
        cancelAnimationFrame(anim); anim = 0
      }
      disegna(t)
    }
    mostra.current = (k: number) => {
      if (k < 0 || k > 3) return
      if (anim && k === aA) return                             // stesso metallo già in colata: nessun secondo giro
      const da = anim ? aA : attuale < 0 ? 0 : attuale
      if (k === da && !anim) return
      if (!fermo) {
        const top = sez.getBoundingClientRect().top + scrollY
        tMira = K + (1 - K) * SOSTE[k]
        const h = document.documentElement, prima = h.style.scrollBehavior
        h.style.scrollBehavior = 'auto'
        scrollTo(0, top + tMira * (sez.offsetHeight - innerHeight))
        h.style.scrollBehavior = prima
        tt = tMira
      }
      if (anim) cancelAnimationFrame(anim)
      aDa = da; aA = k; aT0 = performance.now(); anim = requestAnimationFrame(corri)
    }

    // --- tocco (solo telefono): trascinare di lato fa girare il ciondolo mentre nasce; poi cambia metallo
    let dito = -1, x0 = 0, y0 = 0, g0 = 0, vx = 0, lx = 0, lt = 0, chiesto = 0, inerzia = 0, modo = 0
    const chiediDisegno = () => { if (!chiesto) chiesto = requestAnimationFrame(() => { chiesto = 0; if (!anim) disegna(tt) }) }
    const giù = (e: PointerEvent) => {
      if (!stretto.matches || dito >= 0 || !e.isPrimary) return
      if ((e.target as Element).closest('button, a')) return   // i tasti non muovono il disegno
      dito = e.pointerId; x0 = lx = e.clientX; y0 = e.clientY; g0 = giro; vx = 0; lt = e.timeStamp
      modo = fermo || tt >= K ? 2 : 1
      cancelAnimationFrame(inerzia); inerzia = 0
    }
    const muovi = (e: PointerEvent) => {
      if (e.pointerId !== dito || modo !== 1) return
      const dx = e.clientX - x0
      if (Math.abs(dx) < 4) return
      giro = lim(g0 + dx * 0.011, -1.25, 1.25)
      const dt = Math.max(1, e.timeStamp - lt); vx = (e.clientX - lx) / dt; lx = e.clientX; lt = e.timeStamp
      sez.classList.add('fm-usato-gira'); chiediDisegno()
    }
    const su = (e: PointerEvent) => {
      if (e.pointerId !== dito) return
      dito = -1
      const dx = e.clientX - x0, dy = e.clientY - y0
      if (modo === 1 && Math.abs(vx) > 0.05) {
        let v = vx * 0.011 * 16, prima = performance.now()
        const vai = (ora: number) => {
          const n = Math.min(3, (ora - prima) / 16); prima = ora
          giro = lim(giro + v * n, -1.25, 1.25); v *= Math.pow(0.9, n)
          disegna(tt)
          inerzia = Math.abs(v) > 0.002 && Math.abs(giro) < 1.25 && tt < K ? requestAnimationFrame(vai) : 0
        }
        inerzia = requestAnimationFrame(vai)
      } else if (modo === 2 && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        sez.classList.add('fm-usato-metallo')
        const base = anim ? aA : attuale < 0 ? 0 : attuale
        mostra.current(base + (dx < 0 ? 1 : -1))
      }
      modo = 0
    }
    const via = (e: PointerEvent) => { if (e.pointerId === dito) { dito = -1; modo = 0 } }
    sc.addEventListener('pointerdown', giù); sc.addEventListener('pointermove', muovi)
    sc.addEventListener('pointerup', su); sc.addEventListener('pointercancel', via)

    const ro = new ResizeObserver(misura)
    ro.observe(sc)
    document.fonts?.load('500 12px "JetBrains Mono"').then(misura, () => {})
    return () => {
      ro.disconnect(); cancelAnimationFrame(anim); cancelAnimationFrame(inerzia); cancelAnimationFrame(chiesto); anim = 0
      sc.removeEventListener('pointerdown', giù); sc.removeEventListener('pointermove', muovi)
      sc.removeEventListener('pointerup', su); sc.removeEventListener('pointercancel', via)
      passo.current = () => {}; mostra.current = () => {}
    }
  }, [])

  const parole = (testo: string) => testo.split(' ').map((p, i) => (
    <span key={i} className="fm-w" style={{ '--i': i } as CSSProperties}>{p}{' '}</span>
  ))

  return (
    <section ref={ref} className={`s-forma${fermo ? ' fm-fermo fm-mt-on' : ''}`} id="forma" aria-labelledby="forma-titolo">
      <div className="fm-ancora" id="metalli" aria-hidden="true" />
      <div className="fm-scena" ref={scena}>
        <canvas ref={tela} className="fm-tela" aria-hidden="true" />

        {!fermo && (
          <>
            <div className="fm-t fm-uno">
              <p className="eyebrow">La forma</p>
              <h2 id="forma-titolo" className="fm-grande">Prima<br />la pietra.</h2>
              <p className="fm-nota">Tutto comincia da lei. Il resto le cresce intorno.</p>
            </div>

            <div className="fm-t fm-due">
              <p className="fm-medio">
                <span className="fm-riga" style={{ '--i': 0 } as CSSProperties}>Poi la forma,</span>
                <span className="fm-riga" style={{ '--i': 1 } as CSSProperties}>disegnata attorno a lei.</span>
              </p>
              <p className="fm-nota">Disegnata in 3D, strato dopo strato. Geometrie che a mano non si possono fare.</p>
            </div>

            <div className="fm-t fm-tre">
              <p className="fm-grande fm-parole">{parole('Un pezzo.')}<br />{parole('Nessuno stampo.')}</p>
              <p className="fm-mono"><span>A mano non si fa. Per questo si disegna.</span></p>
            </div>

            <div className="fm-conta" aria-hidden="true">
              <small>Strati</small>
              <i className="fm-binario"><b className="fm-pieno" /><b className="fm-segno" /></i>
              <small>dal basso</small>
            </div>

            <p className="fm-invito fm-invito--gira" aria-hidden="true"><i>‹</i>Trascina<i>›</i></p>
          </>
        )}

        <header className="fm-mt-testa">
          <p className="eyebrow">Metalli</p>
          <h2 className="fm-mt-titolo">Poi il metallo.</h2>
          <p className="fm-mt-sotto">La stessa forma, in quattro metalli. Scegli tu in quale nasce.</p>
        </header>

        <div className="fm-mt-nomi">
          {METALLI.map((m, i) => (
            <div key={m.nome} className="fm-mt-nome" ref={el => { nomi.current[i] = el }}
              style={{ '--c': m.chiaro, '--vis': i === 0 ? 1 : 0, '--cut': i === 0 ? 0 : 1, '--rv': i === 0 ? 1 : 0 } as CSSProperties}>
              <p className="fm-mt-gigante"><span>{m.nome}</span></p>
              <p className="fm-mt-riga">{m.riga}</p>
            </div>
          ))}
        </div>

        <p className="fm-invito fm-invito--metallo" aria-hidden="true"><i>‹</i>Trascina di lato<i>›</i></p>

        <div className="fm-mt-scegli" role="group" aria-label="Scegli il metallo">
          {METALLI.map((m, i) => (
            <button key={m.nome} type="button" ref={el => { tasti.current[i] = el }} aria-pressed={i === 0}
              style={{ '--c': m.chiaro } as CSSProperties} onClick={() => mostra.current(i)}>
              <i aria-hidden="true" />{m.nome}
            </button>
          ))}
        </div>
      </div>

      {fermo && (
        <div className="blocco fm-statico">
          <p className="eyebrow">La forma</p>
          <h2 id="forma-titolo" className="h2">Prima la pietra.</h2>
          <p className="lead">Tutto comincia da lei. Il resto le cresce intorno.</p>
          <p className="fm-medio">Poi la forma, disegnata attorno a lei.</p>
          <p className="lead">Disegnata in 3D, strato dopo strato. Geometrie che a mano non si possono fare.</p>
          <p className="fm-grande">Un pezzo. Nessuno stampo.</p>
          <p className="piccolo">A mano non si fa. Per questo si disegna.</p>
        </div>
      )}
    </section>
  )
}
const NIENTE: number[] = [], TRATTI = [6, 6]

/** le nervature stampate come linee lisce di spessore variabile: un tracciato per fascia di spessore, capi tondi
    (i tratti fitti di spessore appena diverso si fondono senza scalini). Usata anche dalle colate. */
const FASCE = 14, PASSO_W = 0.7
let FA = new Uint8Array(4096)
export function nervature(cx: CanvasRenderingContext2D, G: Griglia, gx: number, gy: number, colore: string, alfa = 0.42) {
  if (!G.npz) return
  const P = G.pieni
  cx.strokeStyle = colore; cx.globalAlpha = alfa; cx.lineCap = 'round'; cx.lineJoin = 'round'
  // fascia di ogni tratto, una volta per chiamata; i tratti contigui della stessa fascia diventano un solo tracciato
  // (capi e giunti tondi: la sagoma è la stessa dei tratti separati, ma il tracciato ha molti meno pezzi)
  if (FA.length < G.npz) FA = new Uint8Array(Math.max(G.npz, FA.length * 2))
  let usate = 0
  for (let i = 0; i < G.npz; i++) { const f = Math.min(FASCE, Math.max(1, Math.round(P[i * 5 + 4] / PASSO_W))); FA[i] = f; usate |= 1 << f }
  for (let f = 1; f <= FASCE; f++) {
    if (!(usate & (1 << f))) continue
    cx.beginPath()
    let ex = NaN, ey = NaN
    for (let i = 0; i < G.npz; i++) {
      if (FA[i] !== f) continue
      const k = i * 5, x0 = gx + P[k], y0 = gy + P[k + 1]
      if (!(Math.abs(x0 - ex) < 0.02 && Math.abs(y0 - ey) < 0.02)) cx.moveTo(x0, y0)
      ex = gx + P[k + 2]; ey = gy + P[k + 3]; cx.lineTo(ex, ey)
    }
    cx.lineWidth = f * PASSO_W; cx.stroke()
  }
  // un filo di luce al centro delle nervature: il contorno liscio sopra la massa
  cx.lineWidth = 0.8; cx.strokeStyle = '#FFF6E2'; cx.globalAlpha = alfa * 0.35
  cx.beginPath()
  let ex = NaN, ey = NaN
  for (let i = 0; i < G.npz; i++) {
    const k = i * 5, x0 = gx + P[k], y0 = gy + P[k + 1]
    if (!(Math.abs(x0 - ex) < 0.02 && Math.abs(y0 - ey) < 0.02)) cx.moveTo(x0, y0)
    ex = gx + P[k + 2]; ey = gy + P[k + 3]; cx.lineTo(ex, ey)
  }
  cx.stroke(); cx.globalAlpha = 1; cx.lineCap = 'butt'
}
