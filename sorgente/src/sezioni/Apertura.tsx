import { useEffect, useRef } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import './apertura.css'

/* Apertura: la copertina. Scena ferma.
   Al centro un diamante taglio brillante vero (57 faccette calcolate: tavola, 8 stelle, 8 bezel, 16 mezze superiori,
   8 principali di padiglione, 16 mezze inferiori; più la cintura) ruotato in 3D, proiettato e reso in caratteri
   su una tela 2D: per ogni cella un raggio sceglie la faccetta più vicina (z-buffer), la faccetta dà la luce,
   la luce dà carattere e tinta. La tavola è vetro: attraverso si vedono le faccette del padiglione dall'interno.
   All'arrivo la copertina è raccolta: occhiello, pietra e riga in un blocco al centro. La pietra è piccola e disegnata
   solo a linee (gli spigoli delle faccette): vive da sola, ruota lentissima e ogni tanto un riflesso corre lungo uno
   spigolo (unico ciclo continuo: ≤ 30 fps, fermo fuori schermo). Scorrendo la copertina si allarga: la pietra cresce
   e si riempie di caratteri, ruota, e il colore passa da bianco freddo al giallo fancy vivid.
   Al tocco: trascinare di lato fa girare la pietra (con un'inerzia breve); lo scorrimento verticale resta libero.
   La pietra resta al centro. Dietro di lei, sullo sfondo, passa la parola KARATS, grande quanto la pietra:
   entra da sinistra ed esce a destra con lo scorrimento (una maschera delle lettere campionata in celle e riempita
   di caratteri con le stesse tinte, più tenue, attraversata da una luce); la sagoma scura della pietra la copre.
   Poi la pietra si raddrizza a tavola in su, si avvicina, e i caratteri si aprono dal centro.
   Scintille brevi solo quando una faccetta passa davanti alla luce (al massimo tre insieme). */

const RIGHE = ['Pietre trovate alla fonte.', 'Forme mai viste.', 'Un pezzo alla volta.']
const FILO = 'rgb(246,236,208)'      // le linee della pietra a riposo: bianco appena caldo

/* ---------- Geometria del brillante (raggio della cintura = 1, y in alto) ---------- */
const RT = 0.56            // raggio della tavola (tavola 56%)
const HC = 0.324           // altezza della corona
const G2 = 0.03            // mezza cintura
const PD = 0.862           // profondità del padiglione
const RS = 0.759           // punta delle stelle (metà strada tra tavola e cintura)
const RQ = 0.249           // punta delle mezze inferiori (lunghe 77%)
const C8 = Math.cos(Math.PI / 8)
const A8 = Math.PI / 4
const MEZZO = (G2 + HC + (-G2 - PD)) / 2     // centro verticale della pietra
const TAVOLA_Y = G2 + HC

const VX: number[] = [], VY: number[] = [], VZ: number[] = []
const pv = (r: number, a: number, y: number) => { VX.push(r * Math.cos(a)); VY.push(y); VZ.push(r * Math.sin(a)) }
for (let k = 0; k < 8; k++) pv(RT, k * A8, TAVOLA_Y)                                              // 0..7   tavola
for (let k = 0; k < 8; k++) pv(RS, (k + 0.5) * A8, G2 + (HC * (1 - RS * C8)) / (1 - RT))          // 8..15  stelle
for (let j = 0; j < 16; j++) pv(1, (j * A8) / 2, G2)                                              // 16..31 cintura sopra
for (let j = 0; j < 16; j++) pv(1, (j * A8) / 2, -G2)                                             // 32..47 cintura sotto
for (let k = 0; k < 8; k++) pv(RQ, (k + 0.5) * A8, -G2 - PD * (1 - RQ * C8))                      // 48..55 mezze inferiori
VX.push(0); VY.push(-G2 - PD); VZ.push(0)                                                         // 56     apice
const NV = VX.length
const T = (k: number) => (k + 8) % 8, S = (k: number) => 8 + ((k + 8) % 8)
const GU = (j: number) => 16 + (j % 16), GD = (j: number) => 32 + (j % 16), Q = (k: number) => 48 + ((k + 8) % 8), CU = 56

// tipi: 0 tavola · 1 stella · 2 bezel · 3 mezza superiore · 4 cintura · 5 principale di padiglione · 6 mezza inferiore
const FACCE: { v: number[]; k: number }[] = [{ v: [0, 1, 2, 3, 4, 5, 6, 7], k: 0 }]
for (let k = 0; k < 8; k++) FACCE.push({ v: [T(k), T(k + 1), S(k)], k: 1 })
for (let k = 0; k < 8; k++) FACCE.push({ v: [T(k), S(k), GU(2 * k), S(k - 1)], k: 2 })
for (let k = 0; k < 8; k++) { FACCE.push({ v: [S(k), GU(2 * k), GU(2 * k + 1)], k: 3 }); FACCE.push({ v: [S(k), GU(2 * k + 1), GU(2 * k + 2)], k: 3 }) }
for (let j = 0; j < 16; j++) FACCE.push({ v: [GU(j), GU(j + 1), GD(j + 1), GD(j)], k: 4 })
for (let k = 0; k < 8; k++) FACCE.push({ v: [GD(2 * k), Q(k), CU, Q(k - 1)], k: 5 })
for (let k = 0; k < 8; k++) { FACCE.push({ v: [Q(k), GD(2 * k), GD(2 * k + 1)], k: 6 }); FACCE.push({ v: [Q(k), GD(2 * k + 1), GD(2 * k + 2)], k: 6 }) }
const NF = FACCE.length
const FK = Uint8Array.from(FACCE, f => f.k)
const FS = new Int16Array(NF + 1)            // inizio dei vertici di ogni faccia in FI
FACCE.forEach((f, i) => { FS[i + 1] = FS[i] + f.v.length })
const FI = Int16Array.from(FACCE.flatMap(f => f.v))
// normali esterne e baricentri nel modello
const NX = new Float32Array(NF), NY = new Float32Array(NF), NZ = new Float32Array(NF)
const BX = new Float32Array(NF), BY = new Float32Array(NF), BZ = new Float32Array(NF)
FACCE.forEach((f, i) => {
  const [a, b, c] = f.v
  const ux = VX[b] - VX[a], uy = VY[b] - VY[a], uz = VZ[b] - VZ[a]
  const wx = VX[c] - VX[a], wy = VY[c] - VY[a], wz = VZ[c] - VZ[a]
  let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
  let bx = 0, by = 0, bz = 0
  for (const v of f.v) { bx += VX[v]; by += VY[v]; bz += VZ[v] }
  bx /= f.v.length; by /= f.v.length; bz /= f.v.length
  if (nx * bx + ny * (by - MEZZO) + nz * bz < 0) { nx = -nx; ny = -ny; nz = -nz }
  const l = Math.hypot(nx, ny, nz)
  NX[i] = nx / l; NY[i] = ny / l; NZ[i] = nz / l; BX[i] = bx; BY[i] = by; BZ[i] = bz
})

/* ---------- Luce, caratteri, tinte ---------- */
const LL = Math.hypot(-0.42, 0.78, 0.55), LX = -0.42 / LL, LY = 0.78 / LL, LZ = 0.55 / LL       // luce principale, in alto a sinistra
const L2L = Math.hypot(0.5, -0.25, 0.85), L2X = 0.5 / L2L, L2Y = -0.25 / L2L, L2Z = 0.85 / L2L   // riflesso interno
const RAMPA = Uint16Array.from('·.:;+*x#%@', c => c.charCodeAt(0))
const LIV = 6
const FREDDO = [[40, 46, 58], [78, 88, 108], [132, 145, 170], [190, 201, 222], [230, 236, 249], [255, 255, 255]]
const GIALLO = [[66, 47, 6], [124, 89, 12], [194, 144, 24], [255, 210, 63], [255, 229, 126], [255, 248, 220]]
const PASSI = 32
const TINTE = Array.from({ length: PASSI + 1 }, (_, s) =>
  FREDDO.map((f, i) => `rgb(${f.map((x, j) => Math.round(x + ((GIALLO[i][j] - x) * s) / PASSI)).join(',')})`))
const MAXC = 9000
const FONT_P = '500 12px "JetBrains Mono",ui-monospace,monospace'   // i caratteri della pietra: misura fissa, scalata
const MAXC_TEL = 6500        // sul telefono: griglia più rada, meno celle per fotogramma
const VITA_SC = 680          // ms di una scintilla
const MT = 24000             // celle della maschera della scritta (se ne elaborano solo le colonne sullo schermo)
const VIS = 5600             // celle della scritta sullo schermo al massimo (la pietra usa il resto)
const VIS_TEL = 4000
const PAROLA = 'KARATS'

/* Tempi della scena (t della sezione). */
const TM = {
  apre: [0.005, 0.16],                          // la copertina raccolta si allarga
  nasce: [0.03, 0.3],                           // la pietra di linee cresce e si riempie di caratteri
  colore: [0.08, 0.4],
  passa: [0.27, 0.61],                          // KARATS attraversa lo schermo dietro la pietra
  testiVia: [0.5, 0.6],
  giro: [0.63, 0.8],                            // si raddrizza a tavola in su e si avvicina
  buco: [0.73, 0.985], fine: [0.975, 1],
} as const
const tr = (t: number, k: readonly [number, number]) => tratto(t, k[0], k[1])

export default function Apertura() {
  const ref = useRef<HTMLElement>(null)
  const scena = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const st = useRef({ t: 0, tDis: -1, lung: 1, chiedi: () => {} })
  const cache = useRef(new Float32Array(7).fill(-9))
  const occh = useRef<HTMLSpanElement>(null)
  const righe = useRef<(HTMLSpanElement | null)[]>([])

  useAvanza(ref, 'scena', (t, el) => {
    const S = st.current
    S.t = t
    if (fermo) return
    const v = [
      dolce(tr(t, TM.apre)),                                         // --ap la copertina si allarga
      dolce(tr(t, TM.nasce)),                                        // --f la pietra prende forma
      dolce(tr(t, TM.colore)),                                       // --col da bianco freddo a giallo
      dolce(tr(t, TM.giro)),                                         // --tu si raddrizza e si avvicina
      1 - tr(t, TM.testiVia),                                        // --fr la riga e l'occhiello cedono
      1 - tratto(t, 0, 0.04),                                        // --c invito a scorrere
      tratto(t, 0.1, 0.16) * (1 - tratto(t, 0.5, 0.56)),             // --tr invito a trascinare (telefono)
    ]
    // si scrive una variabile solo quando cambia davvero (meno ricalcoli di stile)
    const nomi = ['--ap', '--f', '--col', '--tu', '--fr', '--c', '--tr'], k = cache.current, s = el.style
    for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - k[i]) > 0.0005 || (v[i] !== k[i] && (v[i] === 0 || v[i] === 1))) { k[i] = v[i]; s.setProperty(nomi[i], v[i].toFixed(4)) }
    // invito a scorrere spento (anche a sezione lontana, dove t resta a 1): la goccia infinita si ferma
    if ((k[5] === 0) !== el.classList.contains('ka-quieto')) el.classList.toggle('ka-quieto')
    // la tela si ridisegna solo se la scena si è spostata di almeno un pixel (agli estremi sempre)
    if (Math.abs(t - S.tDis) * S.lung >= 1 || t <= 0 || t >= 1) S.chiedi()
  })

  useEffect(() => {
    const cv = tela.current, sc = scena.current, sez = ref.current
    if (!cv || !sc || !sez) return
    const g = cv.getContext('2d'); if (!g) return

    let W = 0, H = 0, dpr = 1, tel = false, pronto = false, vista = true, raf = 0
    let maxc = MAXC, vis = VIS
    let tya = 0, tpi = 0, pya = 0, ppi = 0                          // puntatore: obiettivo e valore addolcito
    let yi = 0, ultOra = 0, ultDis = 0                              // giro lento a riposo (accumulato solo a riposo)
    let gy = 0, gv = 0, dito = -1, dx0 = 0, dt0 = 0, giaUsato = false   // trascinamento col dito e inerzia
    let oyR = 0                                                     // centro della pietra a riposo (copertina raccolta)
    let glF = -1, glJ = 0, glT0 = -1e9, glProx = 900                // riflesso che corre lungo uno spigolo
    const luccica = document.createElement('canvas'); luccica.width = luccica.height = 32
    { const x = luccica.getContext('2d')!, r = x.createRadialGradient(16, 16, 0, 16, 16, 16)
      r.addColorStop(0, 'rgba(255,252,238,1)'); r.addColorStop(0.25, 'rgba(255,236,170,.55)'); r.addColorStop(1, 'rgba(255,220,120,0)')
      x.fillStyle = r; x.fillRect(0, 0, 32, 32) }
    const PX = new Float32Array(NV), PY = new Float32Array(NV), PZ = new Float32Array(NV)
    const RX = new Float32Array(NF), RY = new Float32Array(NF), RZ = new Float32Array(NF)
    const CX = new Float32Array(NF), CY = new Float32Array(NF)
    const FB = new Float32Array(NF), SPEC = new Float32Array(NF), PREV = new Float32Array(NF)
    const ZB = new Float32Array(MAXC), FID = new Int16Array(MAXC), LV = new Int8Array(MAXC), CH = new Uint16Array(MAXC), IN = new Uint8Array(MAXC)
    const BUF = new Uint16Array(1024)
    const scF = new Int16Array(3), scT = new Float64Array(3).fill(-1e9)
    let scUlt = -1e9
    // la scritta: maschera delle lettere campionata in celle (copertura 0..1), ricalcolata solo al cambio di misura
    const TCOP = new Float32Array(MT), TBOR = new Uint8Array(MT), TLV = new Int8Array(MT), TCH = new Uint16Array(MT)
    let tc = 0, tCol = 0, tRig = 0, tcw = 6, tch = 11, tFont = ''
    const maschera = document.createElement('canvas')

    /* La scritta KARATS: una riga sola, grande (alta quanto la pietra), più larga dello schermo. Si campiona una volta
       per misura in una maschera di celle; a ogni disegno si elaborano solo le colonne che sono sullo schermo. */
    const preparaScritta = () => {
      const mf = '800 100px "Manrope Variable",system-ui,sans-serif'
      const m = maschera.getContext('2d', { willReadFrequently: true }); if (!m) return
      m.setTransform(1, 0, 0, 1, 0, 0)
      m.font = mf
      const sp = 12                                                              // spaziatura tra le lettere (in unità da 100px)
      let larg = -sp
      for (const c of PAROLA) larg += m.measureText(c).width + sp
      const cap = m.measureText('K').actualBoundingBoxAscent || 73
      // lettere alte quanto la pietra; sul telefono, dove la pietra prende quasi tutta la larghezza, più alte: si leggono sopra e sotto
      const capPx = misS0() * (tel ? 2.25 : 1.12)
      const k = capPx / cap
      // misura delle celle: le colonne visibili per le righe della scritta restano entro VIS celle
      const ft = Math.max(W < 820 ? 8.5 : tel ? 7 : 9, Math.sqrt((W * capPx) / (0.6 * 1.04 * vis)), Math.sqrt(((larg * k + 40) * (capPx + 40)) / (0.6 * 1.04 * MT)))
      tcw = ft * 0.6; tch = ft * 1.04
      tFont = `500 ${ft.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
      tCol = Math.ceil((larg * k) / tcw) + 2; tRig = Math.ceil(capPx / tch) + 2
      while (tCol * tRig > MT) { tRig--; }
      tc = tCol * tRig
      const SS = 4
      maschera.width = tCol * SS; maschera.height = tRig * SS
      m.setTransform((SS * k) / tcw, 0, 0, (SS * k) / tch, SS, SS)
      m.clearRect(-1e4, -1e4, 2e4, 2e4)
      m.font = mf
      m.textBaseline = 'alphabetic'; m.fillStyle = '#fff'
      let x = 0
      for (const c of PAROLA) { m.fillText(c, x, cap); x += m.measureText(c).width + sp }
      const d = m.getImageData(0, 0, maschera.width, maschera.height).data
      const MW = maschera.width
      for (let r = 0; r < tRig; r++) for (let c = 0; c < tCol; c++) {
        let a = 0
        for (let yy = 0; yy < SS; yy++) for (let xx = 0; xx < SS; xx++) a += d[((r * SS + yy) * MW + c * SS + xx) * 4 + 3]
        TCOP[r * tCol + c] = a / (SS * SS * 255)
      }
      maschera.width = maschera.height = 1
      // i glifi della scritta si preparano adesso, non nel primo fotogramma in cui passa (tinta invisibile, poi si cancella)
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = tFont; g.globalAlpha = 0.003; g.fillStyle = '#000'
      g.fillText(String.fromCharCode(...RAMPA), 0, 20); g.restore()
      // il bordo delle lettere: celle piene con una vicina vuota (prendono più luce, disegnano il contorno)
      for (let r = 0; r < tRig; r++) for (let c = 0; c < tCol; c++) {
        const i = r * tCol + c
        TBOR[i] = TCOP[i] >= 0.2 && (c === 0 || r === 0 || c === tCol - 1 || r === tRig - 1 ||
          TCOP[i - 1] < 0.2 || TCOP[i + 1] < 0.2 || TCOP[i - tCol] < 0.2 || TCOP[i + tCol] < 0.2) ? 1 : 0
      }
    }

    const misS0 = () => (tel ? Math.min(H * 0.2, W * 0.38) : Math.min(H * 0.29, W * 0.19))
    const K0 = () => (tel ? 0.5 : 0.4)                                 // misura della pietra a riposo, rispetto alla piena

    /* La copertina raccolta: pietra piccola al centro, occhiello sopra, riga sotto, centrati come un blocco.
       I testi stanno al loro posto finale nel CSS; qui si misura di quanto spostarli a riposo (--dx, --dy),
       il CSS li riporta al posto con --ap. Le misure ignorano le trasformazioni (offsetLeft/offsetTop). */
    const pos = (el: HTMLElement) => {
      let x = 0, y = 0, e: HTMLElement | null = el
      while (e && e !== sc) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null }
      return [x, y]
    }
    const componi = () => {
      const S = misS0() * K0(), cp = Math.cos(0.44), sp = Math.sin(0.44)
      let a = -1e9, b = 1e9
      for (let i = 0; i < NV; i++) {
        const r = Math.hypot(VX[i], VZ[i]), y = (VY[i] - MEZZO) * cp
        a = Math.max(a, y + r * sp); b = Math.min(b, y - r * sp)
      }
      const su = a * S, giu = -b * S
      const oc = occh.current, li = righe.current
      const gE = tel ? 30 : 38, gR = tel ? 30 : 38
      const eh = oc ? oc.offsetHeight : 0
      oyR = Math.round((51 + H) / 2)                                  // la pietra sta al centro, i testi le si stringono attorno
      sez.style.setProperty('--cyr', `${oyR}px`)
      if (oc) {
        const [x, y] = pos(oc)
        oc.style.setProperty('--dx', `${Math.round(W / 2 - (x + oc.offsetWidth / 2))}px`)
        oc.style.setProperty('--dy', `${Math.round(oyR - su - gE - eh - y)}px`)
      }
      let y0 = oyR + giu + gR
      for (const l of li) {
        if (!l) continue
        const [x, y] = pos(l)
        l.style.setProperty('--dx', `${Math.round(W / 2 - (x + l.offsetWidth / 2))}px`)
        l.style.setProperty('--dy', `${Math.round(y0 - y)}px`)
        y0 += l.offsetHeight
      }
    }

    const misura = () => {
      W = sc.clientWidth; H = sc.clientHeight
      tel = W < 820 || tocco
      dpr = Math.min(devicePixelRatio || 1, W < 820 ? 1.25 : 1.5)          // telefono: tela più leggera
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
      maxc = W < 820 ? MAXC_TEL : MAXC; vis = W < 820 ? VIS_TEL : VIS
      st.current.lung = Math.max(1, sez.offsetHeight - H)
      componi()
      if (pronto) preparaScritta()
      chiedi()
    }

    /* La pietra a linee: spigoli in vista (e, più tenui, quelli dietro, visti attraverso), le faccette che
       prendono la luce si velano appena, e a riposo ogni tanto un riflesso corre lungo uno spigolo della corona.
       Restituisce true finché il riflesso è vivo. */
    const filo = (A: number, ora: number, ox: number, oy: number, Sc: number, riflessi: boolean) => {
      g.lineJoin = 'round'
      // faccette che prendono luce
      g.fillStyle = '#FFF3D2'
      for (let f = 0; f < NF; f++) {
        if (RZ[f] <= 0 || FK[f] === 4 || SPEC[f] < 0.04) continue
        g.globalAlpha = A * Math.min(0.24, SPEC[f] * 0.36)
        g.beginPath()
        for (let j = FS[f]; j < FS[f + 1]; j++) { const v = FI[j], sx = ox + Sc * PX[v], sy = oy - Sc * PY[v]; if (j === FS[f]) g.moveTo(sx, sy); else g.lineTo(sx, sy) }
        g.closePath(); g.fill()
      }
      g.strokeStyle = FILO
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath()
        for (let f = 0; f < NF; f++) {
          if ((RZ[f] > 0) !== (pass === 1) || FK[f] === 4) continue
          for (let j = FS[f]; j < FS[f + 1]; j++) { const v = FI[j], sx = ox + Sc * PX[v], sy = oy - Sc * PY[v]; if (j === FS[f]) g.moveTo(sx, sy); else g.lineTo(sx, sy) }
          g.closePath()
        }
        g.lineWidth = pass ? (tel ? 0.85 : 0.95) : 0.7
        g.globalAlpha = A * (pass ? 0.66 : 0.17)
        g.stroke()
      }
      if (!riflessi) { g.globalAlpha = 1; return false }
      // il riflesso: nasce ogni tanto su uno spigolo della corona rivolta a noi e lo percorre
      if (ora - glT0 > glProx) {
        glF = -1
        for (let prova = 0; prova < 16 && glF < 0; prova++) {
          const f = Math.floor(Math.random() * 57)
          if (RZ[f] > 0.3 && FK[f] <= 3) { glF = f; glJ = Math.floor(Math.random() * (FS[f + 1] - FS[f])) }
        }
        glT0 = ora; glProx = 1700 + Math.random() * 2300
      }
      const u = (ora - glT0) / 820
      if (glF < 0 || u >= 1 || RZ[glF] <= 0) { g.globalAlpha = 1; return u < 1 }
      const m = FS[glF + 1] - FS[glF], p = FI[FS[glF] + glJ], q = FI[FS[glF] + ((glJ + 1) % m)]
      const ax = ox + Sc * PX[p], ay = oy - Sc * PY[p], bx = ox + Sc * PX[q], by = oy - Sc * PY[q]
      const uu = dolce(u), u0 = Math.max(0, uu - 0.4), a = Math.sin(Math.PI * u)
      const hx = ax + (bx - ax) * uu, hy = ay + (by - ay) * uu
      g.strokeStyle = '#FFFBEA'; g.lineWidth = 1.5; g.globalAlpha = A * a
      g.beginPath(); g.moveTo(ax + (bx - ax) * u0, ay + (by - ay) * u0); g.lineTo(hx, hy); g.stroke()
      const R = (tel ? 9 : 11) * (0.6 + 0.4 * a)
      g.drawImage(luccica, hx - R, hy - R, R * 2, R * 2)
      g.globalAlpha = 1
      return true
    }

    const disegna = (ora: number) => {
      const t = fermo ? 0.5 : st.current.t
      st.current.tDis = t
      const riposo = !fermo && t < TM.nasce[0]
      const nasce = tr(t, TM.nasce)
      const form = dolce(nasce)
      const dens = form
      const cresce = 1 - Math.pow(1 - nasce, 3)                       // la pietra esce dal punto: cresce in fretta, poi si posa
      const colore = dolce(tr(t, TM.colore))
      const giro = dolce(tr(t, TM.giro))
      const z = tratto(t, TM.giro[0], 1)
      const tinte = TINTE[Math.round(colore * PASSI)]
      const yaw = 0.42 + t * 2.3 + (1 - nasce) * 1.6 + pya + yi + gy
      const pitch = 0.44 + (Math.PI / 2 - 0.44) * giro + ppi * (1 - giro)
      const off = MEZZO + (TAVOLA_Y - MEZZO) * giro
      const S0 = misS0(), k0 = K0()
      const Sc = S0 * (k0 + (1 - k0) * cresce) * Math.exp(2.3 * Math.pow(z, 1.6))
      const ox = W / 2, oy = oyR                                       // la pietra resta al centro per tutta la scena
      const filoA = fermo ? 0 : 1 - form
      // lo sguardo entra nella tavola: dal suo centro si apre un vuoto che arriva fino al suo bordo
      const buco = Math.pow(tr(t, TM.buco), 1.3) * RT * Sc * 1.04
      const fine = 1 - tr(t, TM.fine)
      // la scritta che passa: entra da fuori a sinistra, esce del tutto a destra
      const passa = tr(t, TM.passa), larT = tCol * tcw
      const tX = -larT + (W + larT) * passa, tY = oy - (tRig * tch) / 2
      const sc0 = Math.max(0, Math.floor(-tX / tcw) - 1), sc1 = Math.min(tCol - 1, Math.ceil((W - tX) / tcw) + 1)
      const conScritta = !fermo && passa > 0 && passa < 1 && tc > 0 && sc1 >= sc0
      const visT = conScritta ? (sc1 - sc0 + 1) * tRig : 0

      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      if (fine <= 0) return false

      // proiezione
      const ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch)
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      for (let i = 0; i < NV; i++) {
        const x = VX[i], y = VY[i] - off, zz = VZ[i]
        const xr = x * ca + zz * sa, zr = -x * sa + zz * ca
        PX[i] = xr; PY[i] = y * cp - zr * sp; PZ[i] = y * sp + zr * cp
        const sx = ox + Sc * xr, sy = oy - Sc * PY[i]
        if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy
      }
      // luce di ogni faccia
      let tavSpec = 0
      for (let f = 0; f < NF; f++) {
        const nx0 = NX[f], ny0 = NY[f], nz0 = NZ[f]
        const nxr = nx0 * ca + nz0 * sa, nzr = -nx0 * sa + nz0 * ca
        const nx = nxr, ny = ny0 * cp - nzr * sp, nz = ny0 * sp + nzr * cp
        RX[f] = nx; RY[f] = ny; RZ[f] = nz
        const bx = BX[f], by = BY[f] - off, bz = BZ[f]
        CX[f] = bx * ca + bz * sa; CY[f] = by * cp - (-bx * sa + bz * ca) * sp
        const k = FK[f]
        let b: number, spec = 0
        if (nz > 0) {
          const dif = Math.max(0, nx * LX + ny * LY + nz * LZ)
          const rr = Math.max(0, 2 * nz * (nx * LX + ny * LY + nz * LZ) - LZ)
          spec = Math.pow(rr, 26)
          // il padiglione visto da fuori rimanda la luce che entra dalla corona: un fuoco che cambia col giro
          const fuoco = Math.pow(0.5 + 0.5 * Math.sin(yaw * 3.1 + f * 1.618 + pitch * 1.7), 6)
          b = k === 4 ? 0.07 + 0.2 * dif : 0.1 + 0.3 * dif + 1.2 * spec + (k >= 5 ? 0.16 + 0.5 * fuoco : 0.1 * fuoco)
          if (k === 0) tavSpec = spec
        } else {
          // faccia vista dall'interno, attraverso la pietra: riflesso interno e un fuoco che cambia col giro
          const ix = -nx, iy = -ny, iz = -nz
          const rr = Math.max(0, 2 * iz * (ix * L2X + iy * L2Y + iz * L2Z) - L2Z)
          const fuoco = Math.pow(0.5 + 0.5 * Math.sin(yaw * 4.2 + f * 2.399 + pitch * 2.1), 10)
          b = k === 4 ? 0.05 : 0.08 + 0.4 * Math.pow(rr, 8) + 0.48 * fuoco
        }
        FB[f] = b
        PREV[f] = SPEC[f]; SPEC[f] = spec
      }
      if (nasce <= 0) return filo(1, ora, ox, oy, Sc, riposo)

      // misura dei caratteri: la griglia segue la pietra (più vicina = caratteri più grandi), mai oltre MAXC celle
      const bx0 = Math.max(0, x0), bx1 = Math.min(W, x1), by0 = Math.max(0, y0), by1 = Math.min(H, y1)
      const area = Math.max(0, bx1 - bx0) * Math.max(0, by1 - by0)
      const nCol = W < 820 ? 42 : tel ? 46 : 86
      const fmin = W < 820 ? 10 : tel ? 9.5 : 9
      const fbase = Math.max(fmin, (2 * S0) / (nCol * 0.6))
      let fs = Math.max(fbase * Math.sqrt(Math.max(1, Sc / S0)), Math.sqrt(area / (0.6 * 1.16 * (maxc - visT) * 0.92)), W / (0.6 * 1000))
      fs = Math.min(44, Math.ceil(fs * 4) / 4)
      const cw = fs * 0.6, chh = fs * 1.16
      let c0 = Math.floor(bx0 / cw), c1 = Math.ceil(bx1 / cw), r0 = Math.floor(by0 / chh), r1 = Math.ceil(by1 / chh)
      let nc = Math.max(0, c1 - c0), nr = Math.max(0, r1 - r0)
      const budget = maxc - visT
      while (nc * nr > budget) { r1--; if (nc * nr <= budget) break; c1--; nc = c1 - c0; nr = r1 - r0 }
      nc = Math.max(0, c1 - c0); nr = Math.max(0, r1 - r0)
      const n = nc * nr
      ZB.fill(-1e9, 0, n); FID.fill(-1, 0, n); IN.fill(0, 0, n)

      // raster: per ogni faccia, le celle che copre; vince la più vicina
      for (let f = 0; f < NF; f++) {
        const nz = RZ[f]
        if (Math.abs(nz) < 0.02) continue
        const tav = FK[f] === 0
        if (tav && nz <= 0) continue
        const a = FS[f], e = FS[f + 1], m = e - a
        let fx0 = 1e9, fx1 = -1e9, fy0 = 1e9, fy1 = -1e9, ar = 0
        for (let j = a; j < e; j++) {
          const v = FI[j], w = FI[j + 1 < e ? j + 1 : a]
          const sx = ox + Sc * PX[v], sy = oy - Sc * PY[v]
          if (sx < fx0) fx0 = sx; if (sx > fx1) fx1 = sx; if (sy < fy0) fy0 = sy; if (sy > fy1) fy1 = sy
          ar += PX[v] * PY[w] - PX[w] * PY[v]
        }
        const sg = ar >= 0 ? 1 : -1
        const ca0 = Math.max(c0, Math.floor(fx0 / cw)), ca1 = Math.min(c1 - 1, Math.floor(fx1 / cw))
        const ra0 = Math.max(r0, Math.floor(fy0 / chh)), ra1 = Math.min(r1 - 1, Math.floor(fy1 / chh))
        if (ca0 > ca1 || ra0 > ra1) continue
        const v0 = FI[a], vx = PX[v0], vy = PY[v0], vz = PZ[v0], nx = RX[f], ny = RY[f]
        for (let r = ra0; r <= ra1; r++) {
          const y = (oy - (r + 0.5) * chh) / Sc
          for (let c = ca0; c <= ca1; c++) {
            const x = ((c + 0.5) * cw - ox) / Sc
            let dentro = true
            for (let j = 0; j < m; j++) {
              const p = FI[a + j], q = FI[a + (j + 1) % m]
              if (((PX[q] - PX[p]) * (y - PY[p]) - (PY[q] - PY[p]) * (x - PX[p])) * sg < 0) { dentro = false; break }
            }
            if (!dentro) continue
            const k = (r - r0) * nc + (c - c0)
            if (tav) { IN[k] = 1; continue }
            const zz = vz - (nx * (x - vx) + ny * (y - vy)) / nz
            if (zz > ZB[k]) { ZB[k] = zz; FID[k] = f }
          }
        }
      }

      // carattere e tinta di ogni cella
      const banda = Math.max(30, Math.min(W, H) * 0.12)
      for (let r = 0; r < nr; r++) {
        const sy = (r0 + r + 0.5) * chh, y = (oy - sy) / Sc
        for (let c = 0; c < nc; c++) {
          const k = r * nc + c, f = FID[k]
          if (f < 0) { LV[k] = -1; continue }
          const sx = (c0 + c + 0.5) * cw, x = (sx - ox) / Sc
          const hh = Math.sin((c0 + c) * 91.7 + (r0 + r) * 47.3) * 9631.17
          let b = FB[f] + 0.07 * (LX * x + LY * y) / (1 + 2.5 * giro) + (hh - Math.floor(hh) - 0.5) * 0.12
          if (IN[k]) b += 0.05 + 0.9 * tavSpec
          if (buco > 0) {
            const d = Math.hypot(sx - ox, sy - oy)
            if (d < buco) { LV[k] = -1; continue }
            if (d < buco + banda) b += 0.55 * (1 - (d - buco) / banda)
          }
          if (dens < 0.999) {
            const h = Math.sin((c0 + c) * 12.9898 + (r0 + r) * 78.233) * 43758.5453
            if (h - Math.floor(h) > dens * 4 * (0.15 + b)) { LV[k] = -1; continue }
          }
          b = lim(b)
          LV[k] = Math.min(LIV - 1, Math.floor(Math.pow(b, 0.85) * LIV))
          CH[k] = RAMPA[Math.min(RAMPA.length - 1, Math.floor(Math.pow(b, 0.7) * RAMPA.length))]
        }
      }

      // la scritta, sullo sfondo: attraversa lo schermo da sinistra a destra all'altezza della pietra, dietro di lei.
      // Stesse tinte della pietra, più tenue; una luce le corre sopra. Si elaborano solo le colonne sullo schermo.
      if (conScritta) {
        const sweep = 1.15 - 1.3 * passa
        for (let r = 0; r < tRig; r++) {
          const base = r * tCol
          for (let c = sc0; c <= sc1; c++) {
            const i = base + c, cov = TCOP[i]
            if (cov < 0.2) { TLV[i] = -1; continue }
            const h = Math.sin(c * 91.7 + r * 47.3) * 9631.17, hf = h - Math.floor(h)
            const dx = c / tCol - sweep - (r / tRig) * 0.08
            const sheen = Math.exp(-(dx * dx) / 0.006)
            const b = lim(Math.min(1, cov * 1.2) * (0.3 + 0.16 * (1 - r / tRig) + (hf - 0.5) * 0.12) + TBOR[i] * 0.34 + 0.4 * sheen * cov)
            TLV[i] = Math.min(LIV - 2,                                     // sfondo: mai il bianco pieno della pietra
               Math.floor(Math.pow(b, 0.85) * LIV))
            TCH[i] = RAMPA[Math.min(RAMPA.length - 1, Math.floor(Math.pow(b, 0.7) * RAMPA.length))]
          }
        }
        g.font = tFont; g.textBaseline = 'middle'; g.textAlign = 'left'
        g.globalAlpha = fine * 0.66
        for (let L = 0; L < LIV; L++) {
          g.fillStyle = tinte[L]
          for (let r = 0; r < tRig; r++) {
            const base = r * tCol
            let a = -1, e = -1
            for (let c = sc0; c <= sc1; c++) if (TLV[base + c] === L) { if (a < 0) a = c; e = c }
            if (a < 0) continue
            const len = e - a + 1
            for (let c = 0; c < len; c++) BUF[c] = TLV[base + a + c] === L ? TCH[base + a + c] : 32
            g.fillText(String.fromCharCode.apply(null, BUF.subarray(0, len) as unknown as number[]), tX + a * tcw, tY + (r + 0.5) * tch)
          }
        }
      }

      g.globalAlpha = fine
      // la sagoma: unione delle facce rivolte a noi, piena e scura, con un filo d'ombra attorno:
      // copre la scritta che passa dietro e stacca la pietra dall'alone. Quando non c'è più né scritta né alone
      // (pietra raddrizzata) coprirebbe solo il fondo, già dello stesso nero: si salta (ed è la fase più pesante).
      const sagoma = conScritta || giro < 0.999
      if (sagoma) {
      if (buco > 0) {
        g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(ox, oy, buco, 0, Math.PI * 2, true); g.clip('evenodd')
      }
      g.beginPath()
      for (let f = 0; f < NF; f++) {
        if (RZ[f] <= 0) continue
        for (let j = FS[f]; j < FS[f + 1]; j++) {
          const v = FI[j], sx = ox + Sc * PX[v], sy = oy - Sc * PY[v]
          if (j === FS[f]) g.moveTo(sx, sy); else g.lineTo(sx, sy)
        }
        g.closePath()
      }
      g.fillStyle = '#060505'; g.strokeStyle = '#060505'; g.lineJoin = 'round'
      if (conScritta) { g.lineWidth = tel ? 14 : 24; g.globalAlpha = fine * 0.7 * form; g.stroke() }
      g.globalAlpha = fine * (conScritta ? 1 : 0.86) * form
      g.fill()
      if (buco > 0) g.restore()
      }

      // i caratteri: una fillText per riga e per tinta
      // misura del carattere fissa, ingrandita con la trasformazione: la misura cambia quasi a ogni fotogramma
      // e ogni misura nuova costerebbe un font nuovo da preparare
      const kf = fs / 12
      g.setTransform(dpr * kf, 0, 0, dpr * kf, 0, 0)
      g.font = FONT_P; g.textBaseline = 'middle'; g.textAlign = 'left'
      g.globalAlpha = fine
      for (let L = 0; L < LIV; L++) {
        g.fillStyle = tinte[L]
        for (let r = 0; r < nr; r++) {
          const base = r * nc
          let a = -1, e = -1
          for (let c = 0; c < nc; c++) if (LV[base + c] === L) { if (a < 0) a = c; e = c }
          if (a < 0) continue
          const len = e - a + 1
          for (let c = 0; c < len; c++) BUF[c] = LV[base + a + c] === L ? CH[base + a + c] : 32
          g.fillText(String.fromCharCode.apply(null, BUF.subarray(0, len) as unknown as number[]), ((c0 + a) * cw) / kf, ((r0 + r + 0.5) * chh) / kf)
        }
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)

      // gli spigoli: linee sottili, quelle interne appena accennate
      if (buco > 0) {
        g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(ox, oy, buco, 0, Math.PI * 2, true); g.clip('evenodd')
      }
      g.lineWidth = tel ? 0.7 : 0.8
      g.strokeStyle = tinte[3]
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath()
        for (let f = 0; f < NF; f++) {
          if ((RZ[f] > 0) !== (pass === 1) || FK[f] === 4) continue
          for (let j = FS[f]; j < FS[f + 1]; j++) {
            const v = FI[j], sx = ox + Sc * PX[v], sy = oy - Sc * PY[v]
            if (j === FS[f]) g.moveTo(sx, sy); else g.lineTo(sx, sy)
          }
          g.closePath()
        }
        g.globalAlpha = fine * (pass ? 0.3 : 0.07) * (0.08 + 0.92 * form)
        g.stroke()
      }
      if (buco > 0) g.restore()

      // le linee della pietra a riposo cedono mentre i caratteri la riempiono
      if (filoA > 0.01) filo(filoA * fine, ora, ox, oy, Sc, false)

      // scintille: nascono solo quando una faccetta della corona passa davanti alla luce
      let vive = false
      if (!fermo && form > 0.55 && giro < 0.55) {
        for (let f = 0; f < NF; f++) {
          if (SPEC[f] > 0.5 && PREV[f] <= 0.5 && FK[f] !== 4 && RZ[f] > 0 && ora - scUlt > 300) {
            let libera = -1
            for (let i = 0; i < 3; i++) { if (scF[i] === f && ora - scT[i] < VITA_SC * 2) { libera = -2; break } if (libera === -1 && ora - scT[i] > VITA_SC) libera = i }
            if (libera >= 0) { scF[libera] = f; scT[libera] = ora; scUlt = ora }
          }
        }
      }
      for (let i = 0; i < 3; i++) {
        const u = (ora - scT[i]) / VITA_SC
        if (u < 0 || u >= 1) continue
        vive = true
        const f = scF[i]
        const a = u < 0.18 ? u / 0.18 : Math.pow((1 - u) / 0.82, 2)
        const sx = ox + Sc * CX[f], sy = oy - Sc * CY[f]
        const lun = Math.min(Sc, S0 * 1.4) * (0.16 + 0.12 * a)
        const rot = 0.2 + u * 0.35
        g.globalAlpha = fine * a
        const alo = g.createRadialGradient(sx, sy, 0, sx, sy, lun * 0.45)
        alo.addColorStop(0, tinte[5]); alo.addColorStop(1, 'rgba(255,240,200,0)')
        g.fillStyle = alo
        g.beginPath(); g.arc(sx, sy, lun * 0.45, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#fffbea'
        g.beginPath()
        for (let q = 0; q < 8; q++) {
          const ang = rot + (q * Math.PI) / 4, l = q % 2 ? lun * 0.42 : lun, w = q % 2 ? 0.9 : 1.4
          const dx = Math.cos(ang), dy = Math.sin(ang)
          g.moveTo(sx - dy * w, sy + dx * w); g.lineTo(sx + dx * l, sy + dy * l); g.lineTo(sx + dy * w, sy - dx * w); g.closePath()
        }
        g.fill()
      }
      g.globalAlpha = 1
      return vive
    }

    const passo = (ora: number) => {
      raf = 0
      if (!pronto) return
      const dt = Math.min(50, ultOra ? ora - ultOra : 16); ultOra = ora
      const riposo = !fermo && st.current.t < TM.nasce[0]
      pya += (tya - pya) * 0.08; ppi += (tpi - ppi) * 0.08
      if (dito < 0 && gv !== 0) { gy += gv * dt / 16; gv *= Math.pow(0.9, dt / 16); if (Math.abs(gv) < 0.0006) gv = 0 }
      const muove = Math.abs(tya - pya) > 0.0004 || Math.abs(tpi - ppi) > 0.0004 || gv !== 0 || dito >= 0
      // a riposo la pietra gira da sola, lentissima: al massimo 30 disegni al secondo
      if (riposo) {
        yi += dt * 0.00017
        if (!muove && ora - ultDis < 32) { chiedi(); return }
      }
      ultDis = ora
      const vive = disegna(ora)
      if (!fermo && (muove || vive || riposo)) chiedi()
    }
    function chiedi() { if (!raf && vista && pronto) raf = requestAnimationFrame(passo) }
    st.current.chiedi = chiedi

    /* Dito: trascinare di lato fa girare la pietra; lasciata, gira ancora un poco (inerzia breve).
       touch-action: pan-y lascia lo scorrimento verticale al browser (che allora manda pointercancel). */
    const giu = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || fermo) return
      dito = e.pointerId; dx0 = e.clientX; dt0 = e.timeStamp; gv = 0
    }
    const muovi = (e: PointerEvent) => {
      if (fermo) return
      if (e.pointerType === 'mouse') {
        tya = (e.clientX / W - 0.5) * 0.32; tpi = (e.clientY / H - 0.5) * 0.12
        chiedi(); return
      }
      if (e.pointerId !== dito) return
      const d = ((e.clientX - dx0) * 4.4) / Math.max(W, 320), dt = Math.max(8, e.timeStamp - dt0)
      dx0 = e.clientX; dt0 = e.timeStamp
      gy += d; gv = gv * 0.4 + ((d * 16) / dt) * 0.6
      if (!giaUsato && Math.abs(d) > 0.004) { giaUsato = true; sez.classList.add('ka-usato') }
      chiedi()
    }
    const lascia = (e: PointerEvent) => { if (e.pointerId !== dito) return; dito = -1; if (e.type === 'pointercancel') gv = 0; gv = lim(gv, -0.12, 0.12); chiedi() }
    const esci = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; tya = 0; tpi = 0; chiedi() }
    sc.addEventListener('pointerdown', giu); sc.addEventListener('pointermove', muovi); sc.addEventListener('pointerleave', esci)
    sc.addEventListener('pointerup', lascia); sc.addEventListener('pointercancel', lascia)

    const io = new IntersectionObserver(([e]) => { vista = e.isIntersecting; if (vista) chiedi() })
    io.observe(sez)
    const ro = new ResizeObserver(misura)
    ro.observe(sc)
    misura()
    let via = false
    const parti = () => { if (via || pronto) return; pronto = true; componi(); preparaScritta(); chiedi() }
    Promise.all([document.fonts?.load('500 12px "JetBrains Mono"'), document.fonts?.load('800 100px "Manrope Variable"'), document.fonts?.load('400 17px "Manrope Variable"')]).then(parti, parti)
    const riserva = setTimeout(parti, 1500)
    document.fonts?.ready.then(() => { if (!via) componi() }, () => {})

    return () => {
      via = true
      cancelAnimationFrame(raf); clearTimeout(riserva)
      io.disconnect(); ro.disconnect()
      sc.removeEventListener('pointerdown', giu); sc.removeEventListener('pointermove', muovi); sc.removeEventListener('pointerleave', esci)
      sc.removeEventListener('pointerup', lascia); sc.removeEventListener('pointercancel', lascia)
      st.current.chiedi = () => {}
    }
  }, [])

  return (
    <section className="s-apertura" id="top" ref={ref} data-tocco={tocco ? '' : undefined}>
      <div className="ka-scena" ref={scena}>
        <div className="ka-alone" aria-hidden="true" />

        <h1 className="solo-lettori">RocciaKarats.com</h1>

        <canvas className="ka-tela" ref={tela} role="img"
          aria-label="Un diamante taglio brillante disegnato a linee che ruota piano; scorrendo si riempie di caratteri, cresce e diventa giallo; dietro, la parola Karats le passa da sinistra a destra" />

        <div className="ka-testo">
          <span className="eyebrow ka-occh" ref={occh}>RocciaKarats.com · gioielli del nuovo King</span>
          <p className="ka-riga">{RIGHE.map((r, i) => <span key={i} className="ka-rl" ref={el => { righe.current[i] = el }}>{r} </span>)}</p>
        </div>

        <div className="ka-scorri" aria-hidden="true"><span>Scorri</span><i /></div>
        <div className="ka-trascina" aria-hidden="true">‹ Trascina ›</div>
      </div>
    </section>
  )
}
