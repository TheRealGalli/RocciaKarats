import { useEffect, useRef, type CSSProperties } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import './carta.css'

/* Ogni pietra ha un nome. Le pietre importanti hanno un rapporto GIA; il suo numero si incide al laser sulla cintura.
   Parente di «Alla fonte» (stessa pietra calcolata, stessa griglia mono) ma non gemella: qui la pietra è FERMA e
   disegnata come un disegno tecnico (spigoli in vista pieni, spigoli nascosti tratteggiati, faccette appena velate).
   Tutto è funzione dello scorrimento, nessun ciclo di animazione.
   1. La pietra di lato, ferma. Una linea laser sottile scende e percorre la cintura: dietro di sé lascia una fila
      di caratteri minuscoli, cifre che girano e si spengono in punti («GIA ·· ···· ····»: nessun numero vero).
   2. La vista ingrandisce sulla cintura (zoom esponenziale nella tela, stile strumento: cornice, righello, mirino);
      a forte ingrandimento la superficie della cintura diventa una grana di caratteri e l'incisione si legge.
   3. Accanto si compila la scheda in mono, riga per riga, solo voci e nessun valore. L'ultima riga si lega all'incisione.
   4. Si torna alla pietra intera: «Prima la carta. Poi l’oro.»
   Al tocco (telefono e tablet), a incisione finita: toccare la cintura fa scendere di nuovo il laser e rifà l'incisione
   (un'animazione breve; il ciclo si ferma appena finisce). */

// ---------------------------------------------------------------- geometria (brillante con cintura spessa)
type Mesh = { v: Float32Array; f: Int16Array[]; n: number; e: Int16Array; fasciaDa: number }
const PI = Math.PI
const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function brillante(): Mesh {
  const P: number[] = [], F: number[][] = []
  const add = (r: number, a: number, y: number) => { P.push(r * Math.cos(a), y, r * Math.sin(a)); return P.length / 3 - 1 }
  const A = PI / 4, T: number[] = [], S: number[] = [], Gt: number[] = [], Gb: number[] = [], L: number[] = []
  const g = 0.028
  for (let k = 0; k < 8; k++) T.push(add(0.56, k * A, 0.3 + g))
  for (let k = 0; k < 8; k++) S.push(add(0.79, (k + 0.5) * A, 0.155 + g))
  for (let j = 0; j < 16; j++) Gt.push(add(1, j * A / 2, g))
  for (let j = 0; j < 16; j++) Gb.push(add(1, j * A / 2, -g))
  for (let k = 0; k < 8; k++) L.push(add(0.22, (k + 0.5) * A, -0.67 - g))
  const C = add(0, 0, -0.86 - g)
  F.push(T.slice())
  for (let k = 0; k < 8; k++) {
    const k1 = (k + 1) % 8, km = (k + 7) % 8, j0 = 2 * k, j1 = 2 * k + 1, j2 = (2 * k + 2) % 16
    F.push([T[k], T[k1], S[k]], [T[k], S[k], Gt[j0], S[km]], [S[k], Gt[j0], Gt[j1]], [S[k], Gt[j1], Gt[j2]])
    F.push([C, L[km], Gb[j0], L[k]], [L[k], Gb[j0], Gb[j1]], [L[k], Gb[j1], Gb[j2]])
  }
  const fasciaDa = F.length
  for (let j = 0; j < 16; j++) { const j1 = (j + 1) % 16; F.push([Gt[j], Gt[j1], Gb[j1], Gb[j]]) }
  // facce girate verso fuori
  const n = P.length / 3
  let my = 0; for (let i = 0; i < n; i++) my += P[i * 3 + 1]; my /= n
  const f = F.map(q => {
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0
    for (let i = 0; i < q.length; i++) {
      const a = q[i] * 3, b = q[(i + 1) % q.length] * 3
      nx += (P[a + 1] - P[b + 1]) * (P[a + 2] + P[b + 2]); ny += (P[a + 2] - P[b + 2]) * (P[a] + P[b]); nz += (P[a] - P[b]) * (P[a + 1] + P[b + 1])
      cx += P[a]; cy += P[a + 1]; cz += P[a + 2]
    }
    return Int16Array.from(nx * cx + ny * (cy / q.length - my) * q.length + nz * cz >= 0 ? q : [...q].reverse())
  })
  // spigoli: coppie di vertici con le due facce che li condividono
  const mappa = new Map<number, number[]>()
  f.forEach((q, fi) => { for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], k = a < b ? a * 256 + b : b * 256 + a; const v = mappa.get(k); if (v) v.push(fi); else mappa.set(k, [a, b, fi]) } })
  const e: number[] = []
  for (const v of mappa.values()) e.push(v[0], v[1], v[2], v[3] ?? v[2])
  return { v: Float32Array.from(P), f, n, e: Int16Array.from(e), fasciaDa }
}
const PIETRA = brillante()

// ---------------------------------------------------------------- testi
const INCISO = 'GIA ·· ···· ····'
const CIFRE = '0123456789'
const FONT_I = '500 20px "JetBrains Mono",ui-monospace,monospace'     // l'incisione: misura fissa, scalata
const GLIFI = '#%&@$*+=<>/\\01:-_|'
const VOCI = ['Colore', 'Origine del colore · naturale', 'Peso · in carati', 'Purezza', 'Rapporto · inciso sulla pietra']
const LUCE = (() => { const l = [-0.45, 0.8, 0.55], n = Math.hypot(...l); return l.map(v => v / n) })()
const ORO = '#FFD23F', CALDO = '#FFF1BF', INK = '#CFC6BC', GRANA = '#8E857B'
const YAW = PI / 16                       // una faccetta della cintura guarda dritta verso di noi
const TILT = 0.15

/** Testo che si decifra da vuoto: ogni carattere prima glifo, poi quello giusto. */
function decifra(b: string, v: number, seme: number) {
  if (v <= 0) return ''
  if (v >= 1) return b
  const n = b.length, passo = Math.floor(v * 30)
  let s = ''
  for (let i = 0; i < n; i++) {
    const soglia = 0.06 + 0.86 * (0.7 * (i / n) + 0.3 * hash(i, seme))
    const c = b[i]
    if (v >= soglia) s += c
    else if (v >= soglia * 0.5) s += c === ' ' ? ' ' : GLIFI[Math.floor(hash(i + seme * 31, passo) * GLIFI.length)]
    else s += ' '
  }
  return s.replace(/\s+$/, '')
}

// tempi della scena
const T = {
  intro: [0, 0.06], introVia: [0.15, 0.21],
  scende: [0.08, 0.13], incide: [0.13, 0.38], sale: [0.38, 0.42],
  avvicina: [0.06, 0.38], zoom: [0.4, 0.56], strumento: [0.5, 0.58], strumentoVia: [0.83, 0.87],
  scheda: [0.57, 0.6], righe: 0.6, passoRiga: 0.042, legame: [0.8, 0.83], legameVia: [0.86, 0.89],
  torna: [0.85, 0.93], fine: [0.9, 0.97],
} as const

export default function Carta() {
  const ref = useRef<HTMLElement>(null)
  const scena = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null)
  const voci = useRef<(HTMLElement | null)[]>([]), righe = useRef<(HTMLLIElement | null)[]>([])
  const etC = useRef<HTMLSpanElement>(null), etI = useRef<HTMLSpanElement>(null), etZ = useRef<HTMLDivElement>(null)
  const passo = useRef<(t: number) => void>(() => {})
  const cache = useRef(new Float32Array(8).fill(-9))
  const telR = useRef(false)
  const invito = useRef<HTMLParagraphElement>(null)

  useAvanza(ref, 'scena', (t, el) => {
    if (fermo) return
    const v = [
      tratto(t, T.intro[0], T.intro[1]),                                              // --ci titolo scritto dal laser
      1 - (telR.current ? tratto(t, 0.44, 0.5) : tratto(t, T.introVia[0], T.introVia[1])), // --co uscita (sul telefono resta sotto la pietra durante l'incisione)
      tratto(t, T.strumento[0], T.strumento[1]) * (1 - tratto(t, T.strumentoVia[0], T.strumentoVia[1])), // --st strumento
      tratto(t, T.scheda[0], T.scheda[1]),                                             // --sc scheda
      tratto(t, T.fine[0], T.fine[1]),                                                 // --fi frase finale
      dolce(tratto(t, T.zoom[0], T.zoom[1])),                                          // --zk ingrandimento
      tratto(t, T.torna[0], T.torna[1]),                                               // --ri ritorno
      tratto(t, 0.93, 0.97),                                                           // --tc invito a toccare (telefono)
    ]
    const nomi = ['--ci', '--co', '--st', '--sc', '--fi', '--zk', '--ri', '--tc'], k = cache.current, s = el.style
    for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - k[i]) > 0.002 || (v[i] !== k[i] && (v[i] === 0 || v[i] === 1))) { k[i] = v[i]; s.setProperty(nomi[i], v[i].toFixed(3)) }
    passo.current(t)
  })

  useEffect(() => {
    const sc = scena.current!, c = tela.current!, g = c.getContext('2d')!
    const bagliore = document.createElement('canvas'); bagliore.width = bagliore.height = 64
    { const x = bagliore.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32)
      r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(0.18, 'rgba(255,210,63,.6)'); r.addColorStop(1, 'rgba(255,210,63,0)')
      x.fillStyle = r; x.fillRect(0, 0, 64, 64) }

    let W = 0, H = 0, dpr = 1, tel = false, f = 11, cw = 7, ch = 12, cols = 0, rows = 0, font = '', avanzo = 0.6
    let X0 = 0, Y0 = 0, S0 = 0, Kfin = 8, Kpre = 2, zx = 0, zy = 0, fw = 0, fh = 0
    let Ex = 0, Ey = 0, passoI = 0                                     // centro dell'incisione e passo dei caratteri, a ingrandimento 1
    let SP: string[] = []
    let tt = fermo ? 1 : 0, ultimo: string[] = []
    let lx = 0, ly = 0                                                   // estremo della scheda per il filo di collegamento
    let rifT0 = -1e9, rafR = 0                                           // incisione rifatta al tocco
    let lung = 1, tDis = -1, vista = true                                // lunghezza della scena (px), ultimo t disegnato, sezione vicina allo schermo
    const DUR_RIF = 2600
    let cx0 = 0, cx1 = 0, cy0 = 0, cy1 = 0                               // dove sta la cintura sullo schermo (per il tocco)
    const PX = new Float32Array(PIETRA.n), PY = new Float32Array(PIETRA.n), PZ = new Float32Array(PIETRA.n)
    const VIS = new Uint8Array(PIETRA.f.length), LF = new Float32Array(PIETRA.f.length)
    let fronte = -1                                                      // la faccetta di cintura più dritta verso di noi
    // fascia visibile: per ogni faccetta di cintura in vista, x sinistra/destra e y alto/basso ai due lati
    const FA = new Float32Array(16 * 6); let nFA = 0

    const proietta = (X: number, Y: number, S: number) => {
      const ca = Math.cos(YAW), sa = Math.sin(YAW), ct = Math.cos(TILT), st = Math.sin(TILT), v = PIETRA.v
      for (let i = 0; i < PIETRA.n; i++) {
        const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct
        PX[i] = X + x1 * S; PY[i] = Y - y2 * S; PZ[i] = z2
      }
      let meglio = -1
      nFA = 0
      for (let fi = 0; fi < PIETRA.f.length; fi++) {
        const q = PIETRA.f[fi]
        let A = 0
        for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; A += PX[a] * PY[b] - PX[b] * PY[a] }
        // con y verso il basso, una faccia girata verso di noi ha area negativa (l'asse y dello schermo è rovesciato)
        VIS[fi] = A < 0 ? 1 : 0
        if (VIS[fi]) {
          // luce della faccia dalla normale in 3D (prodotto vettoriale dei primi tre vertici, già proiettati in z)
          const a = q[0], b = q[1], cc = q[2]
          const ux = PX[b] - PX[a], uy = -(PY[b] - PY[a]), uz = (PZ[b] - PZ[a]) * S
          const vx = PX[cc] - PX[a], vy = -(PY[cc] - PY[a]), vz = (PZ[cc] - PZ[a]) * S
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
          const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn
          if (nz < 0) { nx = -nx; ny = -ny; nz = -nz }
          LF[fi] = Math.max(0, nx * LUCE[0] + ny * LUCE[1] + nz * LUCE[2])
          if (fi >= PIETRA.fasciaDa) {
            const z = (PZ[q[0]] + PZ[q[1]]) / 2
            if (meglio < 0 || z > meglio) { meglio = z; fronte = fi }
            // vertici: Gt[j], Gt[j1], Gb[j1], Gb[j]
            const o = nFA * 6
            FA[o] = PX[q[0]]; FA[o + 1] = PX[q[1]]
            FA[o + 2] = PY[q[0]]; FA[o + 3] = PY[q[1]]; FA[o + 4] = PY[q[3]]; FA[o + 5] = PY[q[2]]
            if (FA[o] > FA[o + 1]) {                                     // sinistra prima
              let s = FA[o]; FA[o] = FA[o + 1]; FA[o + 1] = s
              s = FA[o + 2]; FA[o + 2] = FA[o + 3]; FA[o + 3] = s
              s = FA[o + 4]; FA[o + 4] = FA[o + 5]; FA[o + 5] = s
            }
            // tenute in ordine da sinistra (la grana si scrive riga per riga, da sinistra a destra)
            let j = nFA++
            while (j > 0 && FA[(j - 1) * 6] > FA[j * 6]) {
              for (let m = 0; m < 6; m++) { const s = FA[(j - 1) * 6 + m]; FA[(j - 1) * 6 + m] = FA[j * 6 + m]; FA[j * 6 + m] = s }
              j--
            }
          }
        }
      }
    }

    const misura = () => {
      W = sc.clientWidth; H = sc.clientHeight
      if (!W || !H) return
      tel = W < 820 || tocco
      telR.current = W < 820
      dpr = Math.min(devicePixelRatio || 1, W < 820 ? 1.25 : 1.5)         // telefono: tela più leggera
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr)
      lung = Math.max(1, (ref.current?.offsetHeight ?? H) - H)
      f = tel ? 10 : 11
      font = `500 ${f}px "JetBrains Mono",ui-monospace,monospace`
      g.font = font; cw = g.measureText('M').width || f * 0.6; ch = f * 1.25
      avanzo = cw / f
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch)
      SP = []; let sp = ''; for (let i = 0; i <= cols + 2; i++) { SP.push(sp); sp += ' ' }
      const alto = 51
      if (tel) {
        S0 = W * 0.4; X0 = W / 2; Y0 = alto + (H - alto) * (W < 820 ? 0.3 : 0.26)
        zx = W / 2; zy = alto + (H - alto) * 0.25; fw = W - 24; fh = (H - alto) * 0.34
      } else {
        S0 = Math.min(W * 0.16, (H - alto) * 0.32); X0 = W * 0.34; Y0 = alto + (H - alto) * 0.56
        zx = W * 0.32; zy = alto + (H - alto) * 0.52; fw = Math.min(W * 0.5, 980); fh = (H - alto) * 0.46
      }
      // incisione: al centro della faccetta di cintura di fronte, il 76% della sua larghezza
      proietta(X0, Y0, S0)
      const q = PIETRA.f[fronte]
      Ex = (PX[q[0]] + PX[q[1]] + PX[q[2]] + PX[q[3]]) / 4; Ey = (PY[q[0]] + PY[q[1]] + PY[q[2]] + PY[q[3]]) / 4
      passoI = Math.abs(PX[q[1]] - PX[q[0]]) * 0.76 / INCISO.length
      Kfin = (tel ? W * 0.78 : fw * 0.62) / (passoI * INCISO.length)
      Kpre = tel ? 1.4 : 1.6
      // etichette dello strumento: posti fissi, calcolati a ingrandimento pieno
      const altoF = Math.abs(PY[q[3]] - PY[q[0]]) * Kfin
      if (etC.current) { etC.current.style.left = `${zx - fw / 2 + 40}px`; etC.current.style.top = `${zy - altoF / 2 - 26}px` }
      if (etI.current) { etI.current.style.left = `${zx - passoI * Kfin * INCISO.length / 2}px`; etI.current.style.top = `${zy + altoF / 2 + 12}px` }
      if (etZ.current) { etZ.current.style.left = `${zx + fw / 2 - 30}px`; etZ.current.style.top = `${zy - fh / 2 + 22}px` }
      if (invito.current) invito.current.style.top = `${Y0 + S0 * 0.93 + 20}px`
      // il capo della riga «Rapporto» nella scheda (per il filo verso l'incisione)
      const ri = righe.current[VOCI.length - 1], R = sc.getBoundingClientRect()
      if (ri) { const r = ri.getBoundingClientRect(); lx = r.left - R.left - 10; ly = r.top - R.top + r.height / 2 }
      disegna(tt)
    }

    const scrivi = (i: number, el: HTMLElement | null | undefined, s: string) => {
      if (!el || ultimo[i] === s) return
      ultimo[i] = s; el.textContent = s
    }

    // ---------------------------------------------------------------- un fotogramma
    const disegna = (t: number) => {
      if (!cols) return
      tDis = t
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)

      // ingrandimento: piccolo avvicinamento durante l'incisione, poi lo zoom vero, poi il ritorno
      const pre = fermo ? 0 : dolce(tratto(t, T.avvicina[0], T.avvicina[1]))
      const zz = fermo ? 0 : dolce(tratto(t, T.zoom[0], T.zoom[1]))
      const ri = fermo ? 1 : dolce(tratto(t, T.torna[0], T.torna[1]))
      const lnK = (Math.log(Kpre) * pre + (Math.log(Kfin) - Math.log(Kpre)) * zz) * (1 - ri)
      const k = Math.exp(lnK)
      const sposta = (k - 1) / (Kfin - 1)                                   // 0 a k=1, 1 al massimo
      const Zx = Ex + (zx - Ex) * sposta, Zy = Ey + (zy - Ey) * sposta
      const X = Zx + (X0 - Ex) * k, Y = Zy + (Y0 - Ey) * k, S = S0 * k
      proietta(X, Y, S)
      const eX = Zx, eY = Zy                                                // l'incisione sullo schermo
      cx0 = 1e9; cx1 = -1e9; cy0 = 1e9; cy1 = -1e9
      for (let i = 0; i < nFA; i++) { const o = i * 6; cx0 = Math.min(cx0, FA[o]); cx1 = Math.max(cx1, FA[o + 1]); cy0 = Math.min(cy0, FA[o + 2], FA[o + 3]); cy1 = Math.max(cy1, FA[o + 4], FA[o + 5]) }
      // incisione rifatta al tocco: il laser scende, percorre la cintura, risale (a tempo, non a scorrimento)
      const rif = fermo ? -1 : (performance.now() - rifT0) / DUR_RIF, rifa = rif >= 0 && rif < 1
      const pI = passoI * k, x0I = eX - pI * INCISO.length / 2

      const st = fermo ? 0 : tratto(t, T.strumento[0], T.strumento[1]) * (1 - tratto(t, T.strumentoVia[0], T.strumentoVia[1]))
      const grana = fermo ? 0 : lim((k - 2.5) / (Kfin * 0.6 - 2.5))

      // 1. faccette velate secondo la luce (la fascia di cintura un po' più calda)
      for (let fi = 0; fi < PIETRA.f.length; fi++) {
        if (!VIS[fi]) continue
        const q = PIETRA.f[fi], fascia = fi >= PIETRA.fasciaDa
        g.globalAlpha = fascia ? 0.1 + 0.1 * LF[fi] : 0.015 + 0.09 * LF[fi] * LF[fi]
        g.fillStyle = fascia ? ORO : CALDO
        g.beginPath(); g.moveTo(PX[q[0]], PY[q[0]])
        for (let i = 1; i < q.length; i++) g.lineTo(PX[q[i]], PY[q[i]])
        g.closePath(); g.fill()
      }

      // 2. la grana della cintura, a forte ingrandimento: griglia fissa sullo schermo, ogni cella legge la fascia sotto di sé
      if (grana > 0.01) {
        g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left'
        g.fillStyle = GRANA; g.globalAlpha = 0.55 * grana
        let yMin = 1e9, yMax = -1e9
        for (let i = 0; i < nFA; i++) { const o = i * 6; yMin = Math.min(yMin, FA[o + 2], FA[o + 3], FA[o + 4], FA[o + 5]); yMax = Math.max(yMax, FA[o + 2], FA[o + 3], FA[o + 4], FA[o + 5]) }
        const r0 = Math.max(0, Math.floor(yMin / ch)), r1 = Math.min(rows - 1, Math.ceil(yMax / ch))
        for (let r = r0; r <= r1; r++) {
          const y = (r + 0.5) * ch
          let s = '', a = -1, ult = -1
          for (let i = 0; i < nFA; i++) {
            const o = i * 6, xa = FA[o], xb = FA[o + 1]
            if (xb - xa < 1) continue
            const ca = Math.max(0, Math.ceil(xa / cw - 0.5)), cb = Math.min(cols - 1, Math.floor(xb / cw - 0.5))
            for (let cc = ca; cc <= cb; cc++) {
              const x = (cc + 0.5) * cw, u = (x - xa) / (xb - xa)
              const ya = FA[o + 2] + (FA[o + 3] - FA[o + 2]) * u, yc = FA[o + 4] + (FA[o + 5] - FA[o + 4]) * u
              if (y < Math.min(ya, yc) + 1 || y > Math.max(ya, yc) - 1) continue
              const h = hash(cc * 7 + r * 131, 5)
              if (h > 0.62 * grana + 0.2) continue
              const ch2 = h < 0.08 ? ':' : h < 0.3 ? '·' : '.'
              if (a < 0) { a = cc; s = ch2 } else if (cc > ult) s += SP[cc - ult - 1] + ch2
              else continue
              ult = cc
            }
          }
          if (s) g.fillText(s, a * cw, y)
        }
      }

      // 3. spigoli: in vista pieni, nascosti tratteggiati; la cintura in oro
      const e = PIETRA.e
      g.lineWidth = 1
      g.strokeStyle = INK; g.globalAlpha = 0.16; g.setLineDash([3, 5]); g.beginPath()
      for (let i = 0; i < e.length; i += 4) if (!VIS[e[i + 2]] && !VIS[e[i + 3]]) { g.moveTo(PX[e[i]], PY[e[i]]); g.lineTo(PX[e[i + 1]], PY[e[i + 1]]) }
      g.stroke(); g.setLineDash([])
      g.globalAlpha = 0.62; g.beginPath()
      for (let i = 0; i < e.length; i += 4) {
        const a = e[i + 2], b = e[i + 3]
        if (!(VIS[a] || VIS[b]) || (a >= PIETRA.fasciaDa && b >= PIETRA.fasciaDa)) continue
        if ((a >= PIETRA.fasciaDa) !== (b >= PIETRA.fasciaDa)) continue
        g.moveTo(PX[e[i]], PY[e[i]]); g.lineTo(PX[e[i + 1]], PY[e[i + 1]])
      }
      g.stroke()
      g.strokeStyle = ORO; g.globalAlpha = 0.85; g.lineWidth = 1.2; g.beginPath()
      for (let i = 0; i < e.length; i += 4) {
        const a = e[i + 2], b = e[i + 3]
        if (!(VIS[a] || VIS[b])) continue
        if ((a >= PIETRA.fasciaDa) === (b >= PIETRA.fasciaDa) && !(a >= PIETRA.fasciaDa && b >= PIETRA.fasciaDa && VIS[a] && VIS[b])) continue
        g.moveTo(PX[e[i]], PY[e[i]]); g.lineTo(PX[e[i + 1]], PY[e[i + 1]])
      }
      g.stroke()

      // 4. l'incisione: il laser passa da sinistra a destra; cifre che girano, poi punti
      const qL = rifa ? tratto(rif, 0.1, 0.82) : fermo ? 1 : tratto(t, T.incide[0], T.incide[1]), testa = qL * (INCISO.length + 3.4)
      const legame = fermo ? 0 : tratto(t, T.legame[0], T.legame[1]) * (1 - tratto(t, T.legameVia[0], T.legameVia[1]))
      if (qL > 0) {
        // un carattere fisso, ingrandito con la trasformazione: una misura nuova a ogni fotogramma costerebbe un font nuovo
        const kf = pI / avanzo / 20
        g.font = FONT_I; g.textBaseline = 'middle'; g.textAlign = 'left'
        let caldo = '', freddo = '', aC = -1, aF = -1
        const giro = Math.floor(qL * 140)
        for (let i = 0; i < INCISO.length; i++) {
          const eta = testa - i
          if (eta <= 0) break
          let ch2 = INCISO[i]
          if (ch2 === '·' && eta < 3.2) ch2 = CIFRE[Math.floor(hash(i, giro) * 10)]
          if (eta < 1.4 && qL < 1) { if (aC < 0) aC = i; caldo += SP[i - aC - caldo.length] + ch2 }
          else { if (aF < 0) aF = i; freddo += SP[i - aF - freddo.length] + ch2 }
        }
        g.setTransform(dpr * kf, 0, 0, dpr * kf, 0, 0)
        if (freddo) { g.fillStyle = ORO; g.globalAlpha = 0.78 + 0.22 * legame; g.fillText(freddo, (x0I + aF * pI) / kf, eY / kf) }
        if (caldo) { g.fillStyle = '#FFFFFF'; g.globalAlpha = 1; g.fillText(caldo, (x0I + aC * pI) / kf, eY / kf) }
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        if (legame > 0.01) { const R = pI * INCISO.length * 0.7; g.globalAlpha = legame * 0.35; g.drawImage(bagliore, eX - R, eY - R * 0.35, R * 2, R * 0.7) }
      }

      // 5. il laser: scende dall'alto, percorre la cintura, risale
      const sc1 = rifa ? tratto(rif, 0, 0.1) : fermo ? 0 : tratto(t, T.scende[0], T.scende[1])
      const sale = rifa ? tratto(rif, 0.86, 1) : fermo ? 1 : tratto(t, T.sale[0], T.sale[1])
      if (sc1 > 0 && sale < 1) {
        const hx = x0I + Math.min(testa, INCISO.length) * pI, hy = eY + pI * 0.1
        const ox = hx + W * (tel ? 0.2 : 0.14), oy = 51
        const a = sale, b = sc1                                          // il raggio si accorcia dall'alto quando risale
        const x1 = ox + (hx - ox) * a, y1 = oy + (hy - oy) * a
        const x2 = ox + (hx - ox) * b, y2 = oy + (hy - oy) * b
        g.strokeStyle = ORO
        g.globalAlpha = 0.14; g.lineWidth = 5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke()
        g.globalAlpha = 0.95; g.lineWidth = 1; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke()
        if (b >= 1 && a <= 0) {
          const R = 12 + 6 * hash(Math.floor(qL * 200), 3)
          g.globalAlpha = 0.9; g.drawImage(bagliore, hx - R, hy - R, R * 2, R * 2)
          // scintille: piccoli quadrati che saltano via, funzione dell'avanzamento
          if (qL > 0 && qL < 1) {
            g.fillStyle = CALDO
            const passoS = Math.floor(qL * 220)
            for (let s = 0; s < 9; s++) {
              const vita = hash(s, passoS) , ang = -PI * (0.1 + 0.8 * hash(s + 20, passoS)), d = 4 + 26 * vita
              g.globalAlpha = 1 - vita
              g.fillRect(hx + Math.cos(ang) * d, hy + Math.sin(ang) * d * 0.8, 1.6, 1.6)
            }
          }
        }
      }

      // 6. lo strumento: cornice a squadre, mirino, righelli
      if (st > 0.01) {
        const L = zx - fw / 2, R = zx + fw / 2, Tp = zy - fh / 2, B = zy + fh / 2, s = 18
        // fuori dalla cornice la vista si abbassa: si guarda dentro lo strumento
        g.fillStyle = '#060505'; g.globalAlpha = 0.62 * st; g.beginPath()
        g.rect(0, 0, W, H); g.rect(L, Tp, R - L, B - Tp)
        g.fill('evenodd')
        g.strokeStyle = INK; g.lineWidth = 1; g.globalAlpha = 0.55 * st
        g.beginPath()
        g.moveTo(L, Tp + s); g.lineTo(L, Tp); g.lineTo(L + s, Tp)
        g.moveTo(R - s, Tp); g.lineTo(R, Tp); g.lineTo(R, Tp + s)
        g.moveTo(R, B - s); g.lineTo(R, B); g.lineTo(R - s, B)
        g.moveTo(L + s, B); g.lineTo(L, B); g.lineTo(L, B - s)
        // righello in basso e a sinistra
        const dx = tel ? 7 : 9
        for (let i = 0, x = L + 30; x < R - 30; i++, x += dx) { const h = i % 5 === 0 ? 9 : 4; g.moveTo(x, B - 10); g.lineTo(x, B - 10 - h) }
        for (let i = 0, y = Tp + 30; y < B - 30; i++, y += dx) { const h = i % 5 === 0 ? 9 : 4; g.moveTo(L + 10, y); g.lineTo(L + 10 + h, y) }
        g.stroke()
      }

      // 7. il filo dalla riga «Rapporto» della scheda all'incisione
      if (legame > 0.01 && lx > 0) {
        const ax = lx, ay = ly, bx2 = x0I + pI * INCISO.length + 8, by2 = eY
        const mx = ax + (bx2 - ax) * legame, my = ay + (by2 - ay) * legame
        g.strokeStyle = ORO; g.globalAlpha = 0.8; g.lineWidth = 1; g.setLineDash([2, 4])
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, my); g.stroke(); g.setLineDash([])
        g.fillStyle = ORO; g.fillRect(mx - 2, my - 2, 4, 4)
      }
      g.globalAlpha = 1

      // 8. la scheda: riga per riga
      for (let i = 0; i < VOCI.length; i++) {
        const a = T.righe + i * T.passoRiga, v = fermo ? 1 : tratto(t, a, a + T.passoRiga * 1.15)
        scrivi(i, voci.current[i], decifra(VOCI[i], v, 3 + i))
        const li = righe.current[i]
        if (li) { const s = v.toFixed(2); if (li.style.getPropertyValue('--r') !== s) li.style.setProperty('--r', s) }
      }
    }

    // si ridisegna solo se lo scorrimento ha spostato la scena di almeno un pixel e mezzo (agli estremi sempre)
    passo.current = (t: number) => {
      tt = t
      if (rafR || (Math.abs(t - tDis) * lung < 1.5 && t > 0 && t < 1)) return
      disegna(t)
    }

    const anima = () => {
      rafR = 0
      disegna(tt)
      if (vista && performance.now() - rifT0 < DUR_RIF) rafR = requestAnimationFrame(anima)
      else disegna(tt)
    }
    const tocca = (e: MouseEvent) => {
      if (fermo || !tel || tt < T.sale[1]) return                      // solo a incisione finita
      if (performance.now() - rifT0 < DUR_RIF) return
      const R = sc.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top
      const marg = Math.max(26, (cy1 - cy0) * 0.6)
      if (x < cx0 - 16 || x > cx1 + 16 || y < cy0 - marg || y > cy1 + marg) return
      rifT0 = performance.now()
      ref.current?.classList.add('ca-usato')
      if (!rafR) rafR = requestAnimationFrame(anima)
    }
    sc.addEventListener('click', tocca)

    const io = new IntersectionObserver(([x]) => { vista = x.isIntersecting })   // il ciclo del tocco si ferma fuori schermo
    io.observe(sc)
    const ro = new ResizeObserver(misura)
    ro.observe(sc)
    document.fonts?.load('500 12px "JetBrains Mono"').then(() => { ultimo = []; misura() }, () => {})
    return () => { ro.disconnect(); io.disconnect(); passo.current = () => {}; sc.removeEventListener('click', tocca); cancelAnimationFrame(rafR) }
  }, [])

  const scheda = (
    <div className="ca-scheda" aria-label="Che cosa dice il rapporto GIA">
      <p className="ca-sch-tit"><span>Rapporto GIA</span><em>pietra sciolta</em></p>
      <ol>
        {VOCI.map((v, i) => (
          <li key={i} ref={el => { righe.current[i] = el }} style={{ '--r': fermo ? 1 : 0 } as CSSProperties}>
            <span className="solo-lettori">{v}</span>
            <span className="ca-v" aria-hidden="true" ref={el => { voci.current[i] = el }} />
            <i className="ca-fila" aria-hidden="true" />
          </li>
        ))}
      </ol>
    </div>
  )

  return (
    <section ref={ref} className={`s-carta${fermo ? ' ca-fermo' : ''}`} id="carta" aria-labelledby="carta-titolo">
      {fermo && (
        <div className="blocco ca-statico">
          <p className="eyebrow">Certificato</p>
          <h2 id="carta-titolo" className="h2">Ogni pietra ha un nome.</h2>
          <p className="lead">Le pietre importanti hanno un rapporto GIA. Il suo numero si incide al laser sulla cintura della pietra.</p>
        </div>
      )}
      <div className="ca-scena" ref={scena}>
        <canvas ref={tela} className="ca-tela" aria-hidden="true" />
        {!fermo && (
          <>
            <span className="ca-lab ca-lab-c" ref={etC} aria-hidden="true">Cintura</span>
            <span className="ca-lab ca-lab-i" ref={etI} aria-hidden="true">Inciso al laser</span>
            <div className="ca-zoom" ref={etZ} aria-hidden="true"><span>Ingrandimento</span><i /></div>
            <p className="ca-tocca" ref={invito} aria-hidden="true">Tocca la cintura</p>
            <header className="ca-intro">
              <p className="eyebrow">Certificato</p>
              <h2 id="carta-titolo" className="h2 ca-tit">
                <span className="ca-scritta" style={{ '--k': 0 } as CSSProperties}><span className="ca-testo">Ogni pietra</span><i className="ca-cursore" /></span><br />
                <span className="ca-scritta" style={{ '--k': 1 } as CSSProperties}><span className="ca-testo">ha un nome.</span><i className="ca-cursore" /></span>
              </h2>
              <p className="lead ca-lead">Le pietre importanti hanno un rapporto GIA. Il suo numero si incide al laser sulla cintura.</p>
            </header>
          </>
        )}
        {scheda}
        {!fermo && (
          <div className="ca-fine">
            <p className="ca-f1">Prima la carta.</p>
            <p className="ca-f2">Poi l’oro.</p>
            <p className="ca-f3">La pietra si certifica sciolta, prima di montarla.</p>
          </div>
        )}
      </div>
      {fermo && (
        <div className="blocco ca-statico ca-statico-fine">
          <p className="ca-f1">Prima la carta. <span className="ca-f2">Poi l’oro.</span></p>
          <p className="ca-f3">La pietra si certifica sciolta, prima di montarla.</p>
        </div>
      )}
    </section>
  )
}
