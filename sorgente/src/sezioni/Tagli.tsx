import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import './tagli.css'

/* Tagli: una sola pietra, vista dall'alto e appena inclinata, disegnata come un disegno tecnico vivo.
   Linee sottili delle faccette (corona piena, padiglione tratteggiato come linea nascosta) e, sotto,
   un riempimento in caratteri che segue una luce che gira con lo scorrimento.
   Scorrendo la pietra passa da un taglio all'altro: la cintura è sempre fatta di 96 punti (16 punti chiave,
   uno ogni 6), così ogni taglio si interpola nell'altro vertice per vertice; tavola, stelle, aquiloni,
   gradini e padiglione si ricalcolano a ogni fotogramma dalla cintura interpolata.
   Taglio brillante e taglio a gradini sono due famiglie di faccette che si scambiano il peso durante il passaggio.
   Chiusura: la pietra diventa una forma che non ha nome, con i punti di controllo in vista: si disegna.
   Al tocco (telefono): scorrere di lato sulla pietra porta al taglio dopo o a quello prima (lo scorrimento verticale resta libero). */

const M = 96, NK = 16, PK = M / NK            // punti della cintura, punti chiave, passo fra due chiavi
const TAU = Math.PI * 2
const ST = 0.57, SS = 0.8                     // tavola e punte delle stelle, in frazione della cintura (omotetia)
const CH = 0.26, ZC = -0.82                   // altezza della corona, profondità del padiglione (raggio = 1)
const GRADI = [0.09, 0.18, 0.27]              // gradini, rientro dalla cintura
const ZG = [0.45, 0.8, 1]                     // quota dei gradini, in frazione della corona
const INCL = 0.4                              // inclinazione verso chi guarda (radianti)
const RAMPA = ' .·:-=+*#%@'
const NB = 180, DB = TAU / NB                 // spicchi per il raggio della cintura
const MAX_CELLE = 8600

type RGB = readonly [number, number, number]
type Taglio = { nome: string; riga: string; col: RGB; wb: number; keel: number; g: Float32Array }

// ---------- costruzione dei contorni (x a destra, y in basso, cintura dentro il raggio 1, percorso in senso orario dall'alto)

/** cintura dal raggio in funzione dell'angolo (0 = in alto, senso orario) */
function dalRaggio(r: (th: number) => number) {
  const g = new Float32Array(M * 2)
  for (let i = 0; i < M; i++) { const th = TAU * i / M, R = r(th); g[i * 2] = Math.sin(th) * R; g[i * 2 + 1] = -Math.cos(th) * R }
  return g
}
/** cintura da un poligono fitto (stellato rispetto all'origine): un raggio per punto */
function dalPoligono(p: number[]) {
  const n = p.length / 2
  return dalRaggio(th => {
    const dx = Math.sin(th), dy = -Math.cos(th); let best = 9
    for (let i = 0; i < n; i++) {
      const ax = p[i * 2], ay = p[i * 2 + 1], j = (i + 1) % n, ex = p[j * 2] - ax, ey = p[j * 2 + 1] - ay
      const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue
      const t = (ax * ey - ay * ex) / den, s = (ax * dy - ay * dx) / den
      if (t > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9 && t < best) best = t
    }
    return best
  })
}
/** rettangolo ad angoli tagliati: gli 8 vertici cadono sulle chiavi dispari, le chiavi pari a metà dei lati */
function ottagono(a: number, b: number, c: number) {
  const V = [[a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b]]
  const chiave = (j: number): number[] => {
    j = (j + NK) % NK
    if (j & 1) return V[(j - 1) / 2]
    const p = chiave(j - 1), q = chiave(j + 1); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  }
  const g = new Float32Array(M * 2)
  for (let i = 0; i < M; i++) {
    const j = Math.floor(i / PK), f = (i % PK) / PK, p = chiave(j), q = chiave(j + 1)
    g[i * 2] = p[0] + (q[0] - p[0]) * f; g[i * 2 + 1] = p[1] + (q[1] - p[1]) * f
  }
  return g
}
const ellisse = (a: number, b: number) => dalRaggio(th => 1 / Math.hypot(Math.sin(th) / a, Math.cos(th) / b))
function marquise() {                       // due archi di cerchio, punte in alto e in basso
  const b = 1, w = 0.5, d = (b * b - w * w) / (2 * w), R = d + w, f0 = Math.atan2(b, d), p: number[] = []
  for (let k = 0; k <= 60; k++) { const f = f0 - 2 * f0 * k / 60; p.push(-d + R * Math.cos(f), -R * Math.sin(f)) }
  for (let k = 1; k < 60; k++) { const f = -f0 + 2 * f0 * k / 60; p.push(d - R * Math.cos(f), -R * Math.sin(f)) }
  return dalPoligono(p)
}
function pera() {                           // punta in alto, fianchi convessi, fondo tondo
  const C = 0.3, r = 0.6, fj = -0.35, tip = [0, -1.02]
  const J = [r * Math.cos(fj), C + r * Math.sin(fj)], T1 = [-Math.sin(fj) * 1.2, Math.cos(fj) * 1.2], T0 = [0.78, 0.95]
  const lato: number[][] = []
  for (let k = 0; k <= 30; k++) {
    const s = k / 30, h1 = 2 * s ** 3 - 3 * s * s + 1, h2 = s ** 3 - 2 * s * s + s, h3 = -2 * s ** 3 + 3 * s * s, h4 = s ** 3 - s * s
    lato.push([h1 * tip[0] + h2 * T0[0] + h3 * J[0] + h4 * T1[0], h1 * tip[1] + h2 * T0[1] + h3 * J[1] + h4 * T1[1]])
  }
  const p: number[] = []
  for (const q of lato) p.push(q[0], q[1])
  for (let k = 1; k < 60; k++) { const f = fj + (Math.PI - 2 * fj) * k / 60; p.push(r * Math.cos(f), C + r * Math.sin(f)) }
  for (let k = lato.length - 1; k > 0; k--) p.push(-lato[k][0], lato[k][1])
  return dalPoligono(p)
}
function cuore() {                          // due lobi tondi, incavo in alto, tangenti fino alla punta
  const cx = 0.46, cy = -0.28, r = 0.5, P = [0, 0.92], sh = -0.07
  const f1 = Math.atan2(-Math.sqrt(r * r - cx * cx), -cx)
  const vx = P[0] - cx, vy = P[1] - cy, L = Math.hypot(vx, vy), ft = Math.atan2(vy, vx) - Math.acos(r / L)
  const arco: number[][] = []
  for (let k = 0; k <= 70; k++) { const f = f1 + (ft - f1) * k / 70; arco.push([cx + r * Math.cos(f), cy + r * Math.sin(f) + sh]) }
  const p: number[] = []
  for (const q of arco) p.push(q[0] * 0.95, q[1] * 0.95)
  p.push(P[0], (P[1] + sh) * 0.95)
  for (let k = arco.length - 1; k > 0; k--) p.push(-arco[k][0] * 0.95, arco[k][1] * 0.95)
  return dalPoligono(p)
}
const cuscino = () => dalRaggio(th => 0.9 / Math.pow(Math.abs(Math.sin(th)) ** 3.2 + Math.abs(Math.cos(th)) ** 3.2, 1 / 3.2))
const esagono = () => dalPoligono([0, -1, 0.64, -0.46, 0.64, 0.46, 0, 1, -0.64, 0.46, -0.64, -0.46])

const GIALLO: RGB = [255, 210, 63], ROSA: RGB = [240, 160, 186], BLU: RGB = [130, 176, 248], VERDE: RGB = [70, 200, 140], BIANCO: RGB = [232, 236, 244]

const TAGLI: Taglio[] = [
  { nome: 'Brillante rotondo', riga: 'Il più luminoso. Ogni faccetta lavora per la luce.', col: GIALLO, wb: 1, keel: 0, g: ellisse(0.93, 0.93) },
  { nome: 'Ovale', riga: 'Il fuoco del brillante, in una forma più lunga.', col: ROSA, wb: 1, keel: 0.12, g: ellisse(0.68, 1) },
  { nome: 'Pera', riga: 'Una goccia: tonda da una parte, punta dall’altra.', col: GIALLO, wb: 1, keel: 0, g: pera() },
  { nome: 'Marquise', riga: 'Lunga, affilata. Due punte da proteggere.', col: BIANCO, wb: 1, keel: 0.18, g: marquise() },
  { nome: 'Cuore', riga: 'Il più difficile da tagliare bene.', col: ROSA, wb: 1, keel: 0, g: cuore() },
  { nome: 'Cuscino', riga: 'Angoli morbidi, luce piena. Viene dai tagli antichi.', col: BLU, wb: 1, keel: 0.05, g: cuscino() },
  { nome: 'Princess', riga: 'Quadrato, angoli vivi. Il brillante, messo in squadra.', col: BIANCO, wb: 1, keel: 0, g: ottagono(0.86, 0.86, 0.035) },
  { nome: 'Smeraldo', riga: 'A gradini. Non perdona: si vede tutto.', col: VERDE, wb: 0, keel: 0.3, g: ottagono(0.68, 1, 0.2) },
  { nome: 'Asscher', riga: 'Un quadrato a gradini. Dentro, un corridoio di specchi.', col: BLU, wb: 0, keel: 0, g: ottagono(0.86, 0.86, 0.29) },
  { nome: 'Radiante', riga: 'Gli angoli dello smeraldo, il fuoco del brillante.', col: GIALLO, wb: 1, keel: 0.2, g: ottagono(0.72, 1, 0.16) },
]
const NUOVO: Taglio = { nome: '', riga: '', col: GIALLO, wb: 1, keel: 0, g: esagono() }
const SEI = [0, 1, 2, 4, 6, 7]                // sul telefono: rotondo, ovale, pera, cuore, princess, smeraldo

/** rientro della cintura di d, perpendicolare ai lati (spigoli lungo la bisettrice) */
function rientra(src: Float32Array, d: number, out: Float32Array) {
  for (let i = 0; i < M; i++) {
    const p = (i + M - 1) % M, n = (i + 1) % M
    const x = src[i * 2], y = src[i * 2 + 1]
    let e1x = x - src[p * 2], e1y = y - src[p * 2 + 1], e2x = src[n * 2] - x, e2y = src[n * 2 + 1] - y
    const l1 = Math.hypot(e1x, e1y), l2 = Math.hypot(e2x, e2y)
    if (l1 < 1e-7) { e1x = e2x; e1y = e2y } else { e1x /= l1; e1y /= l1 }
    if (l2 < 1e-7) { e2x = e1x; e2y = e1y } else { e2x /= l2; e2y /= l2 }
    let mx = -e1y - e2y, my = e1x + e2x; const lm = Math.hypot(mx, my) || 1; mx /= lm; my /= lm
    const k = d / Math.max(0.25, mx * -e1y + my * e1x)
    out[i * 2] = x + mx * k; out[i * 2 + 1] = y + my * k
  }
}

// ---------- miniature dell'indice: la stessa geometria, vista dall'alto, in SVG statico
const f2 = (v: number) => v.toFixed(3)
function mini(t: Taglio) {
  const g = t.g; let a = ''
  for (let i = 0; i < M; i++) a += (i ? 'L' : 'M') + f2(g[i * 2]) + ' ' + f2(g[i * 2 + 1])
  a += 'Z'
  let b = ''
  if (t.wb > 0.5) {
    const T = (k: number) => { const i = ((2 * k) % NK) * PK; return [g[i * 2] * ST, g[i * 2 + 1] * ST] }
    const S = (k: number) => { const i = ((2 * k + 1) % NK) * PK; return [g[i * 2] * SS, g[i * 2 + 1] * SS] }
    const K = (j: number) => { const i = (j % NK) * PK; return [g[i * 2], g[i * 2 + 1]] }
    for (let k = 0; k < 8; k++) {
      const t0 = T(k), t1 = T(k + 1), s = S(k), k0 = K(2 * k), k2 = K(2 * k + 2)
      b += `M${f2(t0[0])} ${f2(t0[1])}L${f2(s[0])} ${f2(s[1])}L${f2(t1[0])} ${f2(t1[1])}Z`
      b += `M${f2(k0[0])} ${f2(k0[1])}L${f2(s[0])} ${f2(s[1])}L${f2(k2[0])} ${f2(k2[1])}`
    }
  } else {
    const r = new Float32Array(M * 2)
    for (const d of [GRADI[0], GRADI[2]]) {
      rientra(g, d, r)
      for (let i = 0; i < M; i++) b += (i ? 'L' : 'M') + f2(r[i * 2]) + ' ' + f2(r[i * 2 + 1])
      b += 'Z'
    }
    for (let j = 1; j < NK; j += 2) { const i = j * PK; b += `M${f2(g[i * 2])} ${f2(g[i * 2 + 1])}L${f2(r[i * 2])} ${f2(r[i * 2 + 1])}` }
  }
  return { a, b }
}
const MINI = TAGLI.map(mini)

// numeri pseudo-casuali fissi
const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const HS = new Float32Array(64).map((_, i) => hash(i, 7))

// ---------- fasi della scena
const T0 = 0.14, T1 = 0.85                    // finestra dei tagli
type Fase = { a: number; m: number; d: number; k: number; dm: number }
function fase(t: number, n: number, F: Fase) {
  const p = (n - 1) * tratto(t, T0, T1)
  let a = Math.floor(p), m = dolce(tratto(p - a, 0.55, 1))
  if (a >= n - 1) { a = n - 1; m = 0 }
  F.a = a; F.m = m
  F.d = 0.3 + 0.7 * dolce(tratto(t, 0, 0.075))
  F.k = dolce(tratto(t, 0.875, 0.95))
  F.dm = tratto(t, 0.885, 0.96)
  return p
}
// dove un taglio sta fermo; l'ultimo al bordo della finestra (oltre, il suo nome comincerebbe a uscire)
const tPer = (i: number, n: number) => T0 + Math.min(i + 0.2, n - 1) / (n - 1) * (T1 - T0)

const GRIGIO = [207, 198, 188], CHIARO = [255, 250, 236]
const D_ASSE = [18, 5, 3, 5], D_NASCOSTA = [4, 4], D_PUNTI = [3, 6], D_PIENA: number[] = []
/** mostra o toglie dal disegno un livello di testo (scrive solo quando cambia) */
const mostra = (el: HTMLElement | null, si: boolean) => { if (el && (el.style.display === 'none') === si) el.style.display = si ? '' : 'none' }
const rgb = (c: readonly number[], a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

export default function Tagli() {
  const ref = useRef<HTMLElement>(null)
  const scena = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), indice = useRef<HTMLOListElement>(null)
  const blocchi = useRef<(HTMLDivElement | null)[]>([])
  const introRef = useRef<HTMLElement>(null), fineRef = useRef<HTMLDivElement>(null)
  const passo = useRef<(t: number) => void>(() => {})
  const [ord] = useState(() => (innerWidth < 820 || tocco ? SEI : TAGLI.map((_, i) => i)))
  const n = ord.length
  const stato = useRef({ e: new Float32Array(n).fill(-1), o: new Float32Array(n).fill(-1), attivo: -1, io: -1, ix: -1, ci: -1 })

  useAvanza(ref, 'scena', (t, el) => {
    if (fermo) return
    const S = stato.current, F: Fase = { a: 0, m: 0, d: 0, k: 0, dm: 0 }
    const p = fase(t, n, F)
    // testi dei tagli: entrata e uscita, scritte solo quando cambiano
    for (let i = 0; i < n; i++) {
      const b = blocchi.current[i]; if (!b) continue
      const e = i === 0 ? tratto(t, 0.085, 0.14) : tratto(p, i - 0.36, i + 0.08)
      const o = i < n - 1 ? 1 - tratto(p, i + 0.5, i + 0.63) : 1 - tratto(t, 0.865, 0.89)
      if (Math.abs(e - S.e[i]) > 0.002 || (e !== S.e[i] && (e === 0 || e === 1))) { S.e[i] = e; b.style.setProperty('--e', e.toFixed(3)) }
      if (Math.abs(o - S.o[i]) > 0.002 || (o !== S.o[i] && (o === 0 || o === 1))) { S.o[i] = o; b.style.setProperty('--o', o.toFixed(3)) }
      // fuori scena: display none, così il browser non ricalcola gli stili delle sue lettere a ogni fotogramma
      mostra(b, e > 0 && o > 0)
    }
    const scrivi = (k: 'io' | 'ix' | 'ci', nome: string, v: number) => {
      if (Math.abs(v - S[k]) > 0.002 || (v !== S[k] && (v === 0 || v === 1))) { S[k] = v; el.style.setProperty(nome, v.toFixed(3)) }
    }
    const io = 1 - tratto(t, 0.055, 0.085),          // l'apertura è sparita quando entra il primo taglio
       ix = tratto(t, 0.07, 0.11) * (1 - tratto(t, 0.87, 0.9)), ci = tratto(t, 0.9, 0.97)
    scrivi('io', '--io', io); scrivi('ix', '--ix', ix); scrivi('ci', '--ci', ci)
    mostra(introRef.current, io > 0); mostra(indice.current, ix > 0); mostra(fineRef.current, ci > 0)
    const att = t > 0.87 ? -1 : Math.min(n - 1, Math.floor(p + 0.4))   // cambia quando cambiano pietra e nome, non a metà sosta
    if (att !== S.attivo && indice.current) {
      const li = indice.current.children
      if (S.attivo >= 0) li[S.attivo]?.classList.remove('is-on')
      if (att >= 0) li[att]?.classList.add('is-on')
      S.attivo = att
    }
    passo.current(t)
  })

  useEffect(() => {
    const sc = scena.current!, c = tela.current!, cx = c.getContext('2d')!
    // memoria fissa: niente allocazioni mentre si scorre
    const GI = new Float32Array(M * 2), RG = [new Float32Array(M * 2), new Float32Array(M * 2), new Float32Array(M * 2)]
    const PX = new Float32Array(M), PY = new Float32Array(M), QX = new Float32Array(M), QY = new Float32Array(M)
    const RAD = new Float32Array(NB).fill(1), NRM = new Float32Array(NB)
    const col = [0, 0, 0], tinta = [0, 0, 0]
    let Ws = 0, Hs = 0, dpr = 1, R = 100, ox = 0, oy = 0, tel = false
    let font = '', cw = 6, ch = 10, righe = 0, colonne = 0, gx = 0, gy = 0
    let CXs = new Float32Array(0), CYs = new Float32Array(0)
    // per ogni cella, una volta sola: angolo e raggio sul piano della cintura (prima passata, senza la quota)
    let TH0 = new Float32Array(0), R0 = new Float32Array(0)
    let sa: string[] = [], sb: string[] = []
    let tt = fermo ? tPer(0, n) : 0, ultimo = -9, fontMesso = ''
    let yawC = 1, yawS = 0
    const cI = Math.cos(INCL), sI = Math.sin(INCL)
    const F: Fase = { a: 0, m: 0, d: 1, k: 0, dm: 0 }

    const misura = () => {
      Ws = sc.clientWidth; Hs = sc.clientHeight
      if (!Ws || !Hs) return
      tel = Ws < 820
      dpr = Math.min(devicePixelRatio || 1, tel ? 1.25 : 1.5)          // telefono: tela meno densa, stesso disegno
      c.width = Math.round(Ws * dpr); c.height = Math.round(Hs * dpr); fontMesso = ''
      if (tel && !fermo) {
        // la pietra sta tra l'invito «Scorri di lato» (fino a 51+70+11 px) e il numero del taglio sotto di lei:
        // sugli schermi corti scende e si stringe appena, quanto basta a non toccare le scritte
        const su = 51 + 70 + 18, giu = Hs * 0.95 - Math.min(Ws * 0.28, 128) - 78 - 40
        R = Math.min(Ws * 0.4, Hs * 0.215, (giu - su) / 1.9); ox = Ws / 2
        oy = Math.max(Hs * 0.38, su + 0.95 * R); if (oy + 0.95 * R > giu) oy = giu - 0.95 * R
      } else if (tel) { R = Math.min(Ws * 0.4, Hs * 0.215); ox = Ws / 2; oy = Hs * 0.5 }
      else { R = Math.min(Hs * 0.325, Ws * 0.215); ox = Ws / 2; oy = 51 + (Hs - 51) * (fermo ? 0.47 : 0.4) }
      const bw = 2.16 * R, bh = 2.16 * R
      let f = Math.max(tel ? 10 : 8.5, Math.sqrt((bw * bh) / (0.6 * 1.15 * (tel ? 3000 : MAX_CELLE))))
      for (let giri = 0; giri < 40; giri++) {
        font = `500 ${f.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
        cx.font = font; cw = cx.measureText('M').width || f * 0.6; ch = f * 1.15
        if (Math.floor(bw / cw) * Math.floor(bh / ch) <= MAX_CELLE) break
        f *= 1.05
      }
      colonne = Math.max(1, Math.floor(bw / cw)); righe = Math.max(1, Math.floor(bh / ch))
      gx = ox - colonne * cw / 2; gy = oy - 1.12 * R
      CXs = new Float32Array(colonne); CYs = new Float32Array(righe)
      for (let q = 0; q < colonne; q++) CXs[q] = (gx + (q + 0.5) * cw - ox) / R
      for (let r = 0; r < righe; r++) CYs[r] = (gy + (r + 0.5) * ch - oy) / R
      TH0 = new Float32Array(colonne * righe); R0 = new Float32Array(colonne * righe)
      for (let r = 0; r < righe; r++) for (let q = 0; q < colonne; q++) {
        const X = CXs[q], y1 = CYs[r] / cI
        let th = Math.atan2(X, -y1); if (th < 0) th += TAU
        TH0[r * colonne + q] = th; R0[r * colonne + q] = Math.hypot(X, y1)
      }
      sa = new Array(colonne).fill(' '); sb = new Array(colonne).fill(' ')
      ultimo = -9
      disegna(tt)
    }

    // proiezione: rotazione attorno all'asse verticale (yaw), poi inclinazione verso chi guarda
    let _x = 0, _y = 0
    const pr = (x: number, y: number, z: number) => {
      const x1 = x * yawC - y * yawS, y1 = x * yawS + y * yawC
      _x = ox + R * x1; _y = oy + R * (y1 * cI - z * sI)
    }
    const zOf = (s: number) => CH * lim((1 - s) / (1 - ST))

    const disegna = (t: number) => {
      if (!righe) return
      if (fermo) { F.a = 0; F.m = 0; F.d = 1; F.k = 0; F.dm = 0 } else fase(t, n, F)
      const A = TAGLI[ord[F.a]], B = TAGLI[ord[Math.min(F.a + 1, n - 1)]], m = F.m, k = F.k
      for (let i = 0; i < M * 2; i++) { const v = A.g[i] + (B.g[i] - A.g[i]) * m; GI[i] = v + (NUOVO.g[i] - v) * k }
      let wb = A.wb + (B.wb - A.wb) * m; wb += (NUOVO.wb - wb) * k
      let keel = A.keel + (B.keel - A.keel) * m; keel += (NUOVO.keel - keel) * k
      for (let j = 0; j < 3; j++) { const v = A.col[j] + (B.col[j] - A.col[j]) * m; col[j] = v + (NUOVO.col[j] - v) * k }
      const ws = 1 - wb
      const yaw = fermo ? 0 : 0.045 * Math.sin(t * TAU * 2.5)
      yawC = Math.cos(yaw); yawS = Math.sin(yaw)
      const luce = fermo ? -0.9 : -Math.PI / 2 + t * TAU * 4      // la luce gira attorno alla pietra

      cx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cx.clearRect(0, 0, Ws, Hs)
      // in chiusura la pietra si fa più piccola e sale, per lasciare posto alla frase
      if (F.k > 0) { const z = 1 - (tel ? 0.12 : 0.2) * F.k, su = Hs * (tel ? 0.03 : 0.075) * F.k; cx.setTransform(dpr * z, 0, 0, dpr * z, dpr * ox * (1 - z), dpr * (oy * (1 - z) - su)) }

      // ---- raggio della cintura per spicchio (per il riempimento)
      for (let i = 0; i < M; i++) {
        const j = (i + 1) % M, x0 = GI[i * 2], y0 = GI[i * 2 + 1], x1 = GI[j * 2], y1 = GI[j * 2 + 1]
        let a0 = Math.atan2(x0, -y0), a1 = Math.atan2(x1, -y1)
        if (a0 < 0) a0 += TAU; if (a1 < 0) a1 += TAU
        if (a1 < a0 - Math.PI) a1 += TAU
        if (a1 <= a0) continue
        const r0 = Math.hypot(x0, y0), r1 = Math.hypot(x1, y1), na = Math.atan2(y1 - y0, x1 - x0)
        for (let b = Math.ceil(a0 / DB); b * DB <= a1; b++) { const f = (b * DB - a0) / (a1 - a0); RAD[b % NB] = r0 + (r1 - r0) * f; NRM[b % NB] = na }
      }

      // ---- riempimento in caratteri: ogni cella si riporta sul piano della pietra e prende la luce della sua faccetta
      const fill = (1 - 0.72 * F.dm) * lim((F.d - 0.3) / 0.7)
      if (fill > 0.01) {
        // il font si assegna solo quando cambia: ogni assegnazione obbliga il browser a ricalcolare gli stili della pagina
        if (fontMesso !== font) { cx.font = font; fontMesso = font }
        cx.textBaseline = 'middle'; cx.textAlign = 'left'
        const fino = Math.floor(lim((F.d - 0.3) / 0.6) * righe)
        const base = rgb(col, 0.46 * fill), alto = rgb(CHIARO, 0.92 * fill)
        const L = RAMPA.length - 2
        for (let r = 0; r < fino; r++) {
          const Ys = CYs[r]
          let a0 = -1, a1 = -1, b0 = -1, b1 = -1
          const rb = r * colonne
          for (let q = 0; q < colonne; q++) {
            sa[q] = ' '; sb[q] = ' '
            const X = CXs[q]
            // prima passata: la rotazione (yaw) sposta solo l'angolo, il raggio resta quello calcolato in misura
            let th = TH0[rb + q] - yaw; if (th < 0) th += TAU; else if (th >= TAU) th -= TAU
            let bin = ((th / DB) | 0) % NB
            let s = R0[rb + q] / RAD[bin]
            if (s >= 1.02) continue
            const y1 = (Ys + zOf(s) * sI) / cI, xx = X * yawC + y1 * yawS, yy = -X * yawS + y1 * yawC
            th = Math.atan2(xx, -yy); if (th < 0) th += TAU
            bin = ((th / DB) | 0) % NB
            const Rg = RAD[bin]; s = Math.hypot(xx, yy) / Rg
            if (s >= 1) continue
            let v = 0
            if (wb > 0.01) {
              let bb: number
              if (s < ST * 0.93) {
                // nella tavola si vedono le frecce del padiglione: otto spicchi che si accendono a turno
                const fr = Math.round(th * 8 / TAU) & 7
                bb = 0.1 + 0.42 * Math.pow(0.5 + 0.5 * Math.cos(8 * th + 2 * luce), 6) * (0.5 + 0.5 * Math.cos(s * 14 - luce))
                  + 0.62 * Math.pow(0.5 + 0.5 * Math.cos(fr * TAU / 8 - luce * 1.3 + 2), 14) * (s > 0.18 ? 1 : 0.3)
              } else {
                const kk = Math.round(th * NK / TAU), thk = kk * TAU / NK, anello = s < SS ? 0 : 1
                const id = (anello ? Math.floor(th * NK / TAU) : kk) & 15
                // ogni faccetta ha il suo guadagno: la luce le accende una per una, non a metà pietra
                const gu = HS[id + anello * 16]
                bb = 0.08 + 0.42 * Math.pow(0.5 + 0.5 * Math.cos(thk - luce), 3) * (0.4 + 0.6 * gu)
                  + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(thk * 3 - luce * 2.2 + gu * 6), 16)
              }
              v += bb * wb
            }
            if (ws > 0.01) {
              const d = (1 - s) * Rg, na = NRM[bin]
              const banda = d < GRADI[0] ? 0 : d < GRADI[1] ? 1 : d < GRADI[2] ? 2 : 3
              const bs = banda < 3
                ? 0.08 + 0.4 * Math.pow(0.5 + 0.5 * Math.cos(na - luce + banda * 0.8), 3) + 0.7 * Math.pow(0.5 + 0.5 * Math.cos(na * 2 - luce * 1.6 + banda * 2.1), 14)
                : 0.08 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(d * 44 - luce * 2), 4) * (0.5 + 0.5 * Math.cos(na * 2 + luce))
              v += bs * ws
            }
            v = lim(v)
            const ch2 = RAMPA[1 + Math.round(v * L)]
            if (v > 0.7) { sb[q] = ch2; if (b0 < 0) b0 = q; b1 = q } else { sa[q] = ch2; if (a0 < 0) a0 = q; a1 = q }
          }
          const yr = gy + (r + 0.5) * ch
          if (a0 >= 0) { let z = ''; for (let q = a0; q <= a1; q++) z += sa[q]; cx.fillStyle = base; cx.fillText(z, gx + a0 * cw, yr) }
          if (b0 >= 0) { let z = ''; for (let q = b0; q <= b1; q++) z += sb[q]; cx.fillStyle = alto; cx.fillText(z, gx + b0 * cw, yr) }
        }
      }

      // ---- disegno tecnico
      const linee = F.d >= 1 ? 1 : tratto(F.d, 0.55, 1)
      tinta[0] = col[0] + (255 - col[0]) * 0.55; tinta[1] = col[1] + (255 - col[1]) * 0.55; tinta[2] = col[2] + (255 - col[2]) * 0.55
      cx.lineJoin = 'round'; cx.lineCap = 'round'

      // assi di mezzeria (tratto e punto), fermi
      cx.setLineDash(D_ASSE); cx.lineWidth = 1; cx.strokeStyle = rgb(GRIGIO, 0.16 * linee)
      cx.beginPath()
      cx.moveTo(ox - R * 1.32, oy); cx.lineTo(ox + R * 1.32, oy)
      cx.moveTo(ox, oy - R * 1.3); cx.lineTo(ox, oy + R * 1.2)
      cx.stroke()

      const kd = (j: number) => ((j % NK + NK) % NK) * PK
      const cul = (y: number) => (y < 0 ? -keel : keel)

      // padiglione: linee nascoste, tratteggiate
      cx.setLineDash(D_NASCOSTA); cx.lineWidth = 1
      if (wb > 0.01) {
        cx.strokeStyle = rgb(tinta, 0.3 * wb * linee); cx.beginPath()
        for (let q = 0; q < 8; q++) {
          const i = kd(2 * q), gxp = GI[i * 2], gyp = GI[i * 2 + 1], cy0 = cul(gyp)
          pr(gxp, gyp, 0); cx.moveTo(_x, _y); pr(0, cy0, ZC); cx.lineTo(_x, _y)
          // mezze faccette inferiori: dal punto di mezzo della cintura ai due principali vicini
          const h = kd(2 * q + 1), hx = GI[h * 2], hy = GI[h * 2 + 1]
          for (let nb = 2 * q; nb <= 2 * q + 2; nb += 2) {
            const w = kd(nb), wx = GI[w * 2], wy = GI[w * 2 + 1], cyy = cul(wy)
            pr(hx, hy, 0); cx.moveTo(_x, _y)
            pr(wx + (0 - wx) * 0.7, wy + (cyy - wy) * 0.7, ZC * 0.7); cx.lineTo(_x, _y)
          }
        }
        cx.stroke()
      }
      if (ws > 0.01) {
        cx.strokeStyle = rgb(tinta, 0.3 * ws * linee); cx.beginPath()
        for (let j = 1; j < NK; j += 2) { const i = kd(j); pr(GI[i * 2], GI[i * 2 + 1], 0); cx.moveTo(_x, _y); pr(0, cul(GI[i * 2 + 1]), ZC); cx.lineTo(_x, _y) }
        pr(0, -keel, ZC); cx.moveTo(_x, _y); pr(0, keel, ZC); cx.lineTo(_x, _y)
        cx.stroke()
      }
      cx.setLineDash(D_PIENA)

      // cintura: bordo alto e bordo basso (lo spessore)
      for (let i = 0; i < M; i++) { pr(GI[i * 2], GI[i * 2 + 1], 0); PX[i] = _x; PY[i] = _y; pr(GI[i * 2], GI[i * 2 + 1], -0.04); QX[i] = _x; QY[i] = _y }
      const quanti = F.d >= 1 ? M : Math.floor(M * lim((F.d - 0.3) / 0.45))
      cx.strokeStyle = rgb(tinta, 0.35 * linee); cx.lineWidth = 1; cx.beginPath()
      for (let i = 0; i <= quanti && i <= M; i++) { const j = i % M; if (i) cx.lineTo(QX[j], QY[j]); else cx.moveTo(QX[j], QY[j]) }
      cx.stroke()
      cx.strokeStyle = rgb(tinta, 0.9); cx.lineWidth = 1.25; cx.beginPath()
      for (let i = 0; i <= quanti && i <= M; i++) { const j = i % M; if (i) cx.lineTo(PX[j], PY[j]); else cx.moveTo(PX[j], PY[j]) }
      cx.stroke()

      // corona brillante: tavola, stelle, aquiloni, mezze faccette superiori
      if (wb > 0.01 && linee > 0) {
        cx.strokeStyle = rgb(tinta, 0.78 * wb * linee); cx.lineWidth = 1; cx.beginPath()
        const zS = zOf(SS)
        for (let q = 0; q < 8; q++) {
          const it = kd(2 * q), it2 = kd(2 * q + 2), is = kd(2 * q + 1)
          pr(GI[it * 2] * ST, GI[it * 2 + 1] * ST, CH); const tx0 = _x, ty0 = _y
          pr(GI[it2 * 2] * ST, GI[it2 * 2 + 1] * ST, CH); const tx1 = _x, ty1 = _y
          pr(GI[is * 2] * SS, GI[is * 2 + 1] * SS, zS); const sx = _x, sy = _y
          cx.moveTo(tx0, ty0); cx.lineTo(tx1, ty1)                                  // lato della tavola
          cx.moveTo(tx0, ty0); cx.lineTo(sx, sy); cx.lineTo(tx1, ty1)               // stella
          cx.moveTo(PX[it], PY[it]); cx.lineTo(sx, sy); cx.lineTo(PX[it2], PY[it2]) // aquiloni
          cx.moveTo(sx, sy); cx.lineTo(PX[is], PY[is])                              // mezze faccette superiori
        }
        cx.stroke()
      }

      // gradini: anelli rientrati e spigoli che li legano
      if (ws > 0.01 && linee > 0) {
        for (let g = 0; g < 3; g++) rientra(GI, GRADI[g], RG[g])
        cx.strokeStyle = rgb(tinta, 0.78 * ws * linee); cx.lineWidth = 1; cx.beginPath()
        for (let g = 0; g < 3; g++) {
          const r = RG[g], z = CH * ZG[g]
          for (let i = 0; i <= M; i++) { const j = i % M; pr(r[j * 2], r[j * 2 + 1], z); if (i) cx.lineTo(_x, _y); else cx.moveTo(_x, _y) }
        }
        for (let j = 1; j < NK; j += 2) {
          const i = kd(j); cx.moveTo(PX[i], PY[i])
          for (let g = 0; g < 3; g++) { pr(RG[g][i * 2], RG[g][i * 2 + 1], CH * ZG[g]); cx.lineTo(_x, _y) }
        }
        cx.stroke()
      }

      // chiusura: la forma nuova con i suoi punti di controllo, come in un programma di disegno
      if (F.dm > 0.01) {
        const a = F.dm
        cx.setLineDash(D_PUNTI); cx.strokeStyle = rgb(GIALLO, 0.3 * a); cx.lineWidth = 1
        cx.beginPath(); cx.ellipse(ox, oy, R * 1.14, R * 1.14 * cI, 0, 0, TAU); cx.stroke(); cx.setLineDash(D_PIENA)
        cx.strokeStyle = rgb(GIALLO, 0.85 * a); cx.fillStyle = '#060505'
        for (let j = 0; j < NK; j++) {
          const i = kd(j), p0 = kd(j) - 1 < 0 ? M - 1 : i - 1, p1 = (i + 1) % M
          let tx = PX[p1] - PX[p0], ty = PY[p1] - PY[p0]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l
          const h = (j & 1 ? 14 : 22) * lim(a * 1.6 - (j / NK) * 0.6)
          if (h > 0.5) {
            cx.beginPath(); cx.moveTo(PX[i] - tx * h, PY[i] - ty * h); cx.lineTo(PX[i] + tx * h, PY[i] + ty * h); cx.stroke()
            cx.beginPath(); cx.arc(PX[i] - tx * h, PY[i] - ty * h, 2.2, 0, TAU); cx.arc(PX[i] + tx * h, PY[i] + ty * h, 2.2, 0, TAU); cx.fill(); cx.stroke()
          }
          cx.fillRect(PX[i] - 3, PY[i] - 3, 6, 6); cx.strokeRect(PX[i] - 3, PY[i] - 3, 6, 6)
        }
      }
    }

    // si ridisegna solo se lo scorrimento è cambiato di più di una soglia minima (meno di un pixel di dito)
    passo.current = (t: number) => {
      tt = t
      if (Math.abs(t - ultimo) < 0.0006 && t > 0 && t < 1) return
      ultimo = t; disegna(t)
    }
    const ro = new ResizeObserver(misura)
    ro.observe(sc)
    document.fonts?.load('500 12px "JetBrains Mono"').then(misura, () => {})
    return () => { ro.disconnect(); passo.current = () => {} }
  }, [n, ord])

  const vai = (i: number) => {
    const s = ref.current; if (!s) return
    const top = s.getBoundingClientRect().top + scrollY
    scrollTo({ top: top + tPer(i, n) * (s.offsetHeight - innerHeight), behavior: 'smooth' })
  }

  /* Dito: un gesto di lato sulla scena passa al taglio dopo (verso sinistra) o a quello prima (verso destra).
     Mentre il dito si muove la pietra lo segue appena; lasciata, torna al centro. touch-action: pan-y nel CSS. */
  const vaiRef = useRef(vai); vaiRef.current = vai
  useEffect(() => {
    const sc = scena.current, sez = ref.current, cv = tela.current
    if (!sc || !sez || !cv || fermo) return
    let id = -1, x0 = 0, y0 = 0, dx = 0, lato = false
    const torna = () => { cv.style.transition = 'transform .4s cubic-bezier(.2,.8,.2,1)'; cv.style.transform = '' }
    const giu = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !(innerWidth < 820 || tocco)) return
      const t = parseFloat(sez.style.getPropertyValue('--t')) || 0
      if (t < 0.06 || t > 0.9) return                                  // solo mentre i tagli sono in scena
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; lato = false
      cv.style.transition = 'none'
    }
    const muovi = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      dx = e.clientX - x0
      if (!lato && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.3) lato = true
      if (lato) cv.style.transform = `translate3d(${(Math.sign(dx) * Math.min(Math.abs(dx), 160) * 0.35).toFixed(1)}px,0,0)`
    }
    const su = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = -1; torna()
      if (e.type === 'pointercancel' || !lato || Math.abs(dx) < 44) return
      const S = stato.current, t = parseFloat(sez.style.getPropertyValue('--t')) || 0
      const ora = S.attivo >= 0 ? S.attivo : t < 0.5 ? -1 : n
      const dopo = Math.max(0, Math.min(n - 1, ora + (dx < 0 ? 1 : -1)))
      if (dopo !== ora) { vaiRef.current(dopo); sez.classList.add('tg-usato') }
    }
    sc.addEventListener('pointerdown', giu); sc.addEventListener('pointermove', muovi)
    sc.addEventListener('pointerup', su); sc.addEventListener('pointercancel', su)
    return () => {
      sc.removeEventListener('pointerdown', giu); sc.removeEventListener('pointermove', muovi)
      sc.removeEventListener('pointerup', su); sc.removeEventListener('pointercancel', su)
    }
  }, [n])

  const nome = (testo: string) => {
    const L = testo.replace(/ /g, '').length
    let i = 0
    return testo.toUpperCase().split(' ').map((p, w) => (
      <Fragment key={w}>
        {w > 0 && ' '}
        <span className="tg-parola">{[...p].map((ch, q) => {
          const k = i++
          const st = {
            '--i': k, '--n': L, '--c': (Math.abs(k - (L - 1) / 2) / Math.max(1, (L - 1) / 2)).toFixed(3),
            '--dx': ((hash(k, 3) - 0.5) * 3).toFixed(2), '--dy': ((hash(k, 5) - 0.5) * 2.4).toFixed(2), '--dr': ((hash(k, 9) - 0.5) * 70).toFixed(1),
          } as CSSProperties
          return <span key={q} className="tg-l" style={st}>{ch}</span>
        })}</span>
      </Fragment>
    ))
  }

  const tot = String(n).padStart(2, '0')
  const intro = (
    <>
      <p className="eyebrow">Tagli</p>
      <h2 id="tagli-titolo" className="h2">Ogni taglio.<br /><span className="tg-oro">Dal più classico al più nuovo.</span></h2>
      <p className="lead">La pietra giusta per la forma giusta. Il nuovo King sceglie il taglio pensando al pezzo che diventerà.</p>
    </>
  )

  return (
    <section ref={ref} className={`s-tagli${fermo ? ' tg-fermo' : ''}`} id="tagli" aria-labelledby="tagli-titolo">
      <div className="tg-scena" ref={scena}>
        <canvas ref={tela} className="tg-tela" aria-hidden="true" />

        {!fermo && (
          <>
            <header className="tg-intro" ref={introRef}>{intro}</header>
            {ord.map((ti, i) => {
              const T = TAGLI[ti]
              return (
                <div key={ti} className={`tg-taglio tg-v${ti}`} ref={el => { blocchi.current[i] = el }} style={{ display: 'none' }}>
                  <p className="tg-num"><b>{String(i + 1).padStart(2, '0')}</b><span>/ {tot}</span></p>
                  <p className="tg-riga">{T.riga}</p>
                  <h3 className="tg-nome" aria-label={T.nome}><span aria-hidden="true">{nome(T.nome)}</span></h3>
                </div>
              )
            })}

            <ol className="tg-indice" ref={indice} aria-label="Indice dei tagli" style={{ display: 'none' }}>
              {ord.map((ti, i) => (
                <li key={ti}>
                  <button type="button" onClick={() => vai(i)} aria-label={TAGLI[ti].nome} title={TAGLI[ti].nome}>
                    <svg viewBox="-1.12 -1.12 2.24 2.24" aria-hidden="true" focusable="false">
                      <path className="tg-m-f" d={MINI[ti].b} />
                      <path className="tg-m-g" d={MINI[ti].a} />
                    </svg>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                  </button>
                </li>
              ))}
            </ol>

            <p className="tg-dito" aria-hidden="true">‹ Scorri di lato ›</p>

            <div className="tg-fine" ref={fineRef} style={{ display: 'none' }}>
              <p className="tg-fine-a">Se un taglio non esiste,</p>
              <p className="tg-fine-b">si disegna.</p>
              <p className="tg-fine-c">Modelli di ogni taglio, anche i più nuovi. Oppure uno che prima non c’era.</p>
            </div>
          </>
        )}
      </div>

      {/* meno movimento: la pietra ferma sopra, tutti i tagli in un elenco qui sotto */}
      {fermo && (
        <div className="blocco largo tg-statico">
          {intro}
          <ol className="tg-elenco">
            {TAGLI.map((T, i) => (
              <li key={i}>
                <svg viewBox="-1.12 -1.12 2.24 2.24" aria-hidden="true" focusable="false">
                  <path className="tg-m-f" d={MINI[i].b} />
                  <path className="tg-m-g" d={MINI[i].a} />
                </svg>
                <div>
                  <p className="tg-e-n"><b>{String(i + 1).padStart(2, '0')}</b> {T.nome}</p>
                  <p className="tg-e-r">{T.riga}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="tg-fine-statico">Se un taglio non esiste, <span className="tg-oro">si disegna.</span></p>
          <p className="piccolo">Modelli di ogni taglio, anche i più nuovi. Oppure uno che prima non c’era.</p>
        </div>
      )}
    </section>
  )
}
