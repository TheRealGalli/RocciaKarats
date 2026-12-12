import { useEffect, useRef, useState } from 'react'
import { useAvanza, tratto, dolce, lim, fermo, tocco } from '../roccia'
import StarBorder from '../reactbits/StarBorder'
import './uno.css'

/* Uno · «Su richiesta». Il King non fa serie: un pezzo, per una persona.
   Scena ferma. In alto una sola riga di parole giganti (CHIEDI · TROVA · DISEGNA · CONSEGNA) che scorre di lato:
   ogni parola è un suo livello composito mosso solo con transform; la parola al centro si accende cambiando
   l'opacità di una copia piena già pronta (niente contorni o ombre animati). Sotto, la sua frase entra a modo suo.
   Dietro e sotto, su una tela grande solo quanto serve, un astuccio da gioielliere di tre quarti:
   riempimento in caratteri ASCII tenui (scatola, interno, cuscino con la fessura, coperchio a cerniera)
   e spigoli a linee sottili. Dentro, il pezzo prende forma di passo in passo:
   CHIEDI l'astuccio si apre, vuoto, con un punto di luce · TROVA compare la pietra (un brillante vero, faccette calcolate)
   · DISEGNA l'anello e le griffe le crescono attorno, con due cerchi di costruzione · CONSEGNA il coperchio si chiude
   e dalla fessura esce un lampo. Alla fine l'astuccio chiuso, con il nastro e un sigillo con la R, e la luce che filtra.
   Tutto è funzione dello scorrimento: si disegna solo quando la scena cambia davvero. */

const PASSI = [
  { p: 'Chiedi', f: 'Tu dici che cosa vuoi.' },
  { p: 'Trova', f: 'Il King trova la pietra.' },
  { p: 'Disegna', f: 'La forma nasce attorno a lei.' },
  { p: 'Consegna', f: 'Un pezzo. Il tuo.' },
] as const
const FINALE = [['Uno', 'solo.'], ['Non', 'si', 'ripete.']] as const
const IG = 'https://www.instagram.com/therealgallo.recs/'
const CONTA = ['01', '02', '03', '04']

const RAMPA = ' .·:-=+*#%@'
const ORO = '#FFD23F', LUCE = '#FFF3CF'
const TRATTO_COSTR = [3, 5], PIENO: number[] = []
const FESSURA_W = [7, 3, 1.2], FESSURA_A = [0.07, 0.22, 0.85]
const AMAX = 1.78                                     // apertura massima del coperchio (radianti, poco più di 100°)

/** Dove sta la riga: u = 0..3 è la parola al centro; sotto 0 entra da destra, sopra 3 esce a sinistra.
    Sul telefono la prima parola entra un poco dopo: la frase d'apertura, nella stessa fascia, se ne va prima che arrivi. */
let ENTRA = 0.01, INTRO0 = 0.07, INTRO1 = 0.13
function posizione(t: number) {
  if (t < 0.14) return -1.15 * (1 - tratto(t, ENTRA, 0.14))
  if (t < 0.7) return (t - 0.14) / 0.56 * 3   // lineare: la riga segue il dito, senza soste né scatti
  return 3 + 1.3 * tratto(t, 0.7, 0.8)
}

// --- stato della scena: un vettore riscritto a ogni passo
const S = new Float32Array(20)
const ANG = 0, PIETRA = 1, ANELLO = 2, COSTR = 3, GIRO = 4, LAMPO = 5, NASTRO = 6, SIGILLO = 7, FILTRA = 8, PUNTO = 9, ALZA = 10, RAGGI = 11, SP = 12
const ZOOM = 13, ORBITA = 14, CORSA = 15, SIG_LUCE = 16
// la chiusura: il coperchio scende tra CH0 e CH1, rallenta, tocca a SCATTO, si alza appena e si assesta
const CH0 = 0.622, CH1 = 0.7, SCATTO = CH0 + 0.8 * (CH1 - CH0)
function coperchio(t: number) {
  const k = tratto(t, CH0, CH1)
  if (k < 0.8) { const q = 1 - k / 0.8; return q * q * q * (0.4 + 0.6 * q) }     // parte deciso, rallenta in fondo
  return 0.028 * Math.sin(Math.PI * (k - 0.8) / 0.2)                          // piccolo rimbalzo, poi fermo
}
function scena(t: number, u: number) {
  const apre = dolce(tratto(t, 0, 0.12))
  S[ANG] = (0.22 + (AMAX - 0.22) * apre) * coperchio(t)
  S[PUNTO] = tratto(t, 0.02, 0.1) * (1 - tratto(u, 0.55, 0.9))
  S[PIETRA] = dolce(tratto(u, 0.4, 0.95))
  S[RAGGI] = tratto(u, 0.55, 0.95) * (1 - tratto(u, 1.2, 1.6))
  // DISEGNA: la vista si avvicina, l'anello nasce girando piano, la pietra scende sulle nervature
  S[ZOOM] = dolce(tratto(t, 0.39, 0.47)) * (1 - dolce(tratto(t, 0.56, 0.62)))
  S[ORBITA] = 0.75 * Math.sin(Math.PI * dolce(tratto(t, 0.39, 0.62)))
  S[ANELLO] = tratto(t, 0.41, 0.53)
  S[ALZA] = 1 - dolce(tratto(t, 0.49, 0.555))
  S[COSTR] = tratto(t, 0.41, 0.45) * (1 - tratto(t, 0.53, 0.58))
  S[GIRO] = (Math.PI / 4) * 3 * dolce(tratto(u, 0.4, 1.85)) + 0.9 * dolce(tratto(t, 0.4, 0.6))
  // CONSEGNA: lo scatto, il lampo che corre nella fessura, poi il coperchio si decora e il sigillo si accende
  S[LAMPO] = tratto(t, SCATTO - 0.003, SCATTO + 0.002) * (1 - tratto(t, SCATTO + 0.012, SCATTO + 0.06))
  S[CORSA] = tratto(t, SCATTO, SCATTO + 0.03)
  S[NASTRO] = dolce(tratto(t, 0.705, 0.76))
  S[SIGILLO] = dolce(tratto(t, 0.71, 0.745))
  S[SIG_LUCE] = tratto(t, 0.715, 0.735) * (1 - tratto(t, 0.745, 0.8))
  S[FILTRA] = tratto(t, 0.72, 0.8)
  S[SP] = dolce(tratto(t, 0.72, 0.86))                              // l'astuccio scende sotto la frase finale
}

// --- geometria (y in alto, z verso chi guarda). Facce in senso antiorario viste da fuori.
const IB = 0, IL = 16                                  // base 0-15, coperchio 16-31
const ZC = [-0.62, -0.5, -0.38, -0.26, -0.15, -0.07, 0, 0.07, 0.15, 0.26, 0.38, 0.5, 0.62]
const NXC = 15, NZC = ZC.length, IC = 32               // cuscino: griglia NXC × NZC
const IS = IC + NXC * NZC                              // pietra: 16 cintura, 8 tavola, 1 apice
const IR = IS + 25, NR = 128                           // anello: bordo esterno e interno del gambo
const IW = IR + NR * 2, NW = 28                        // due finestre a goccia dove il gambo si sdoppia
const IP = IW + 2 * NW, NPR = 30                       // nervature della testa: 6 × NPR punti
const IK = IP + 6 * NPR, NK = 40                       // cerchi di costruzione: orizzontale e verticale
const NNV = 30, NNG = 8                                // nervature del coperchio: 4 curve × NNV, 2 discese × NNG
const IN = IK + NK * 2
const IG_ = IN + 4 * NNV + 2 * NNG, NSG = 24           // sigillo: disco
const IRR = IG_ + NSG                                  // la R: 9 punti
const ILP = IRR + 9                                    // punto di luce sul cuscino
const IFU = ILP + 1                                    // il fuoco dello zoom: il centro dell'anello
const NV = IFU + 1
const KS = 13                                          // il gambo si apre in nervature a KS passi dalla cima
const KW = 22                                          // fin dove arriva, scendendo, la finestra del gambo
const BASE = [
  -1, 0, .72, 1, 0, .72, 1, 0, -.72, -1, 0, -.72,
  -1, .46, .72, 1, .46, .72, 1, .46, -.72, -1, .46, -.72,
  -.9, .46, .62, .9, .46, .62, .9, .46, -.62, -.9, .46, -.62,
  -.9, .14, .62, .9, .14, .62, .9, .14, -.62, -.9, .14, -.62,
]
const COPERCHIO = [
  -1, .46, .72, 1, .46, .72, 1, .46, -.72, -1, .46, -.72,
  -1, .64, .72, 1, .64, .72, 1, .64, -.72, -1, .64, -.72,
  -.86, .71, .58, .86, .71, .58, .86, .71, -.58, -.86, .71, -.58,
  -.86, .455, .58, .86, .455, .58, .86, .455, -.58, -.86, .455, -.58,
]
const B_FUORI = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
const B_BORDO = [[4, 5, 9, 8], [5, 6, 10, 9], [6, 7, 11, 10], [7, 4, 8, 11]]
const B_DENTRO = [[15, 14, 10, 11], [12, 15, 11, 8], [14, 13, 9, 10]]
const L_FACCE = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 9, 8], [5, 6, 10, 9], [6, 7, 11, 10], [7, 4, 8, 11], [8, 9, 10, 11], [0, 3, 2, 1]]
const L_FODERA = 9, L_PANNELLO = [12, 15, 14, 13]
// coperchio: due nervature per lato nascono dal sigillo, si allargano e si richiudono sul bordo (una finestra a goccia),
// poi una sola scende morbida sul fianco. Coordinate già nel mondo, sul coperchio chiuso.
const NERV_C: number[] = []
{
  const bz = (a: number, b: number, c: number, d: number, u: number) => { const m = 1 - u; return m * m * m * a + 3 * m * m * u * b + 3 * m * u * u * c + u * u * u * d }
  for (const lx of [1, -1]) for (const lz of [1, -1]) for (let i = 0; i < NNV; i++) {
    const u = i / (NNV - 1), a0 = lz * 0.5, r = 0.205
    const x = bz(Math.cos(a0) * r, 0.42, 0.7, 0.9, u) * lx, z = bz(Math.sin(a0) * r, lz * 0.3, lz * 0.16, 0, u)
    const y = x * lx > 0.86 ? 0.711 - (x * lx - 0.86) / 0.141 * 0.07 : 0.711
    NERV_C.push(x, y + 0.002, z)
  }
  for (const lx of [1, -1]) for (let i = 0; i < NNG; i++) {
    const u = i / (NNG - 1), x = 0.9 + 0.101 * Math.min(1, u * 3)
    NERV_C.push(lx * Math.min(1.001, x), u < 0.34 ? 0.711 - 0.07 * u / 0.34 : 0.641 - 0.5 * (u - 0.34) / 0.66 * (1 - 0.3 * (u - 0.34)), 0)
  }
}
// la R del sigillo, nel piano del coperchio (a verso destra, b verso il fondo)
const R_AB = [-.05, -.08, -.05, .08, .018, .08, .048, .058, .048, .022, .018, 0, -.05, 0, 0, 0, .056, -.08]
const LX = -0.45, LY = 0.75, LZ = 0.5, LN = Math.hypot(LX, LY, LZ)
const HX = LX / LN, HY = LY / LN, HZ = LZ / LN + 1, HN = Math.hypot(HX, HY, HZ)   // mezzo vettore per i riflessi

export default function Uno() {
  const ref = useRef<HTMLElement>(null)
  const scenaRef = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), fondoRef = useRef<HTMLCanvasElement>(null)
  const riga = useRef<HTMLDivElement>(null), conta = useRef<HTMLSpanElement>(null)
  const testa = useRef<HTMLDivElement>(null), intro = useRef<HTMLParagraphElement>(null)
  const fine = useRef<HTMLDivElement>(null), invito = useRef<HTMLDivElement>(null)
  const passo = useRef<(t: number) => void>(() => {})
  const invitoTocca = useRef<HTMLParagraphElement>(null)
  const [vivo, setVivo] = useState(fermo)               // StarBorder montato (e quindi animato) solo quando serve
  const vivoRef = useRef(fermo)

  useAvanza(ref, 'scena', t => {
    if (fermo) return
    const v = t > 0.82
    if (v !== vivoRef.current) { vivoRef.current = v; setVivo(v) }
    passo.current(t)
  })

  useEffect(() => {
    const sc = scenaRef.current!, c = tela.current!, cx = c.getContext('2d')!, rg = riga.current!, nConta = conta.current!
    const voci = Array.from(rg.children) as HTMLElement[]
    const piene = voci.map(v => v.querySelector('.s-uno__piena') as HTMLElement)
    const frasi = voci.map(v => v.querySelector('.s-uno__frase') as HTMLElement)
    const frasiDentro = voci.map(v => v.querySelector('.s-uno__frase > span') as HTMLElement)
    const parole = Array.from(fine.current!.querySelectorAll('.s-uno__w > span')) as HTMLElement[]
    const off = document.createElement('canvas'), ox = off.getContext('2d', { willReadFrequently: true })!
    const fc = fondoRef.current!, fx = fc.getContext('2d')!

    // sprite di luce: disegnati una volta sola
    const stella = document.createElement('canvas'); stella.width = stella.height = 128
    { const a = stella.getContext('2d')!, g = a.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.08, 'rgba(255,243,207,.9)'); g.addColorStop(0.3, 'rgba(255,210,63,.2)'); g.addColorStop(1, 'rgba(255,210,63,0)')
      a.fillStyle = g; a.fillRect(0, 0, 128, 128); a.globalCompositeOperation = 'lighter'
      for (const [ww, hh] of [[64, 1.3], [1.3, 44]]) {
        const l = a.createRadialGradient(64, 64, 0, 64, 64, Math.max(ww, hh))
        l.addColorStop(0, 'rgba(255,248,225,.95)'); l.addColorStop(1, 'rgba(255,210,63,0)')
        a.fillStyle = l; a.fillRect(64 - ww, 64 - hh, ww * 2, hh * 2)
      } }
    const alone = document.createElement('canvas'); alone.width = alone.height = 64
    { const a = alone.getContext('2d')!, g = a.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      a.fillStyle = g; a.fillRect(0, 0, 64, 64) }

    // vertici: mondo (W*), vista (V*), schermo (X, Y) in pixel CSS della tela
    const WX = new Float32Array(NV), WY = new Float32Array(NV), WZ = new Float32Array(NV)
    const VX = new Float32Array(NV), VY = new Float32Array(NV), VZ = new Float32Array(NV), X = new Float32Array(NV), Y = new Float32Array(NV)
    const metti = (i: number, x: number, y: number, z: number) => { WX[i] = x; WY[i] = y; WZ[i] = z }
    for (let i = 0; i < 16; i++) metti(IB + i, BASE[i * 3], BASE[i * 3 + 1], BASE[i * 3 + 2])
    for (let i = 0; i < NXC; i++) for (let j = 0; j < NZC; j++) {
      const x = -0.9 + 1.8 * i / (NXC - 1), z = ZC[j]
      const gonfio = Math.sqrt(Math.max(0, 1 - (Math.abs(x) / 0.9) ** 6)) * Math.sqrt(Math.max(0, 1 - (Math.abs(z) / 0.62) ** 4))
      metti(IC + i * NZC + j, x, 0.15 + 0.2 * gonfio - 0.1 * Math.exp(-((z / 0.06) ** 2)) * gonfio, z)
    }
    for (let q = 0; q < NERV_C.length / 3; q++) metti(IN + q, NERV_C[q * 3], NERV_C[q * 3 + 1], NERV_C[q * 3 + 2])
    for (let k = 0; k < NSG; k++) { const a = k / NSG * Math.PI * 2; metti(IG_ + k, Math.cos(a) * 0.17, 0.715, -Math.sin(a) * 0.17) }
    for (let k = 0; k < 9; k++) metti(IRR + k, R_AB[k * 2], 0.716, -R_AB[k * 2 + 1])
    metti(ILP, 0, 0.27, 0)
    metti(IFU, 0, 0.6, 0)

    let Ws = 0, Hs = 0, dpr = 1, col = 0, righe = 0, cw = 6, ch = 11, font = '', telefono = false
    let ox0 = 0, oy0 = 0, tw = 0, thh = 0, scala0 = 100
    let peso = 0, manoAng = 0, manoGiu = 0, manoK = 1, manoFondo = 0, manoApre = 1   // scrigno aperto a mano (vedi «tocco o clic»)
    let fd = 1, fCol = 0, fRig = 0, fW = 10, fH = 14, fFont = '', fRnd = new Float32Array(0)
    let s1: string[] = [], s2: string[] = [], s3: string[] = []
    // fondo: righe preparate una volta, ridisegnato solo quando cambia davvero (la polvere ferma non costa nulla)
    let fA: string[] = [], fB: string[] = [], fR1: string[] = [], fR2: string[] = [], fX1 = new Int16Array(0), fX2 = new Int16Array(0)
    let fondoChiave = NaN, fontMesso = '', fFontMesso = ''
    let zonaTesto = 0, sfuma: CanvasGradient | null = null        // nello zoom lo scrigno si spegne sotto le scritte in alto
    const IDX = new Int16Array(NR), LUN = new Float32Array(3), GIRO_F = new Int16Array(4)
    const larghe = new Float32Array(4), pos = new Float32Array(4), centri = new Float32Array(4)
    let tt = fermo ? 1 : 0, ultimo = -9, ultimoConto = -1, invX = -1, invY = -1
    const cache = new Float32Array(32).fill(-9)
    const scrivi = (k: number, v: number) => { if (Math.abs(v - cache[k]) > 0.002 || (v !== cache[k] && (v === 0 || v === 1))) { cache[k] = v; return true } return false }

    const misura = () => {
      Ws = sc.clientWidth; Hs = sc.clientHeight
      if (!Ws || !Hs) return
      telefono = Ws < 820 || tocco
      if (Ws < 820) { ENTRA = 0.04; INTRO0 = 0.025; INTRO1 = 0.065 } else { ENTRA = 0.01; INTRO0 = 0.07; INTRO1 = 0.13 }
      dpr = Math.min(devicePixelRatio || 1, 1.25)
      // la tela copre solo la zona dell'astuccio (coperchio aperto compreso)
      const Hv = fermo ? Math.min(Hs, innerHeight) : Hs              // meno movimento: la scena è alta quanto il testo, lo scrigno no
      scala0 = telefono ? Math.min(Ws * 0.27, Hv * 0.13) : Math.min(Ws * 0.15, Hv * 0.2)
      // la tela copre tutta la scena: nello zoom lo scrigno esce dai bordi
      tw = Ws; ox0 = 0; oy0 = 0; thh = Hs
      c.style.left = ox0 + 'px'; c.style.top = oy0 + 'px'; c.style.width = tw + 'px'; c.style.height = thh + 'px'
      c.width = Math.round(tw * dpr); c.height = Math.round(thh * dpr); fontMesso = ''
      const max = telefono ? 5200 : 14000
      let f = Math.max(telefono ? 8 : 8, Math.sqrt((tw * thh) / (0.6 * 1.12 * max)))
      for (let g = 0; g < 40; g++) {
        font = `500 ${f.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
        cx.font = font; cw = cx.measureText('M').width || f * 0.6; ch = f * 1.12
        if (Math.floor(tw / cw) * Math.floor(thh / ch) <= max) break
        f *= 1.04
      }
      col = Math.max(1, Math.floor(tw / cw)); righe = Math.max(1, Math.floor(thh / ch))
      cw = tw / col; ch = thh / righe
      off.width = col; off.height = righe
      s1 = new Array(col).fill(' '); s2 = new Array(col).fill(' '); s3 = new Array(col).fill(' ')
      let x = 0, hv = 0
      for (let i = 0; i < 4; i++) { larghe[i] = voci[i].offsetWidth; pos[i] = x; centri[i] = x + larghe[i] / 2; x += larghe[i]; hv = Math.max(hv, voci[i].offsetHeight) }
      zonaTesto = rg.offsetTop + hv
      sfuma = cx.createLinearGradient(0, zonaTesto + 4, 0, zonaTesto + 24)
      sfuma.addColorStop(0, 'rgba(0,0,0,1)'); sfuma.addColorStop(1, 'rgba(0,0,0,0)')
      // fondo ASCII: tutta la scena, al massimo ~6000 celle, densità ≤ 1.25
      fd = Math.min(devicePixelRatio || 1, telefono ? 1 : 1.25)          // il fondo è tenue: sul telefono basta densità 1
      fc.width = Math.round(Ws * fd); fc.height = Math.round(Hs * fd); fFontMesso = ''
      const ff = Math.max(10, Math.sqrt(Ws * Hs / (0.75 * 6000)))
      fCol = Math.max(1, Math.floor(Ws / (ff * 0.6))); fRig = Math.max(1, Math.floor(Hs / (ff * 1.25)))
      fW = Ws / fCol; fH = Hs / fRig
      fx.font = `400 ${ff.toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
      const fm = fx.measureText('M').width || ff * 0.6
      fFont = `400 ${(ff * fW / fm).toFixed(2)}px "JetBrains Mono",ui-monospace,monospace`
      fRnd = new Float32Array(fCol * fRig)
      fA = new Array(fCol).fill(' '); fB = new Array(fCol).fill(' '); fR1 = new Array(fRig).fill(''); fR2 = new Array(fRig).fill('')
      fX1 = new Int16Array(fRig); fX2 = new Int16Array(fRig); fondoChiave = NaN
      for (let i = 0; i < fRnd.length; i++) { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; fRnd[i] = v - Math.floor(v) }
      cache.fill(-9); ultimoConto = -1; ultimo = -9
      passo.current(tt)
    }

    // --- strati HTML: solo transform e opacità, scritti solo quando cambiano
    const muovi = (t: number, u: number) => {
      if (fermo) return
      let Xc: number
      if (u <= 0) Xc = centri[0] + u * Ws * 0.75
      else if (u >= 3) Xc = centri[3] + (u - 3) * Ws * 0.75
      else { const i = Math.floor(u); Xc = centri[i] + (u - i) * (centri[i + 1] - centri[i]) }
      const base = Ws / 2 - Xc
      if (scrivi(0, base)) for (let i = 0; i < 4; i++) voci[i].style.transform = `translate3d(${(base + pos[i]).toFixed(1)}px,0,0)`
      for (let i = 0; i < 4; i++) {
        const a = Math.abs(u - i), acceso = 1 - tratto(a, 0, 0.7), v = 1 - tratto(a, 0.1, 0.34)
        if (scrivi(1 + i, acceso)) piene[i].style.opacity = acceso.toFixed(3)
        if (scrivi(5 + i, v)) {
          const fr = frasi[i].style, q = 1 - v
          if (i === 0) { fr.opacity = v.toFixed(3); fr.transform = `translate3d(0,${(q * 26).toFixed(1)}px,0)` }
          else if (i === 1) { fr.opacity = v.toFixed(3); fr.transform = `scale(${(1 + q * 0.35).toFixed(3)},1)` }
          else if (i === 2) { fr.transform = `translate3d(${(-q * 100).toFixed(2)}%,0,0)`; frasiDentro[i].style.transform = `translate3d(${(q * 100).toFixed(2)}%,0,0)`; fr.opacity = v > 0.001 ? '1' : '0' }
          else { fr.opacity = v.toFixed(3); fr.transform = `scale(${(1 + q * 0.25).toFixed(3)})` }
        }
      }
      const n = Math.round(lim(u, 0, 3))
      if (n !== ultimoConto) { ultimoConto = n; nConta.textContent = CONTA[n] }
      const io = 1 - tratto(t, INTRO0, INTRO1), to = 1 - tratto(t, 0.73, 0.79)
      if (scrivi(9, io)) { intro.current!.style.opacity = io.toFixed(3); intro.current!.style.transform = `translate3d(0,${((1 - io) * -24).toFixed(1)}px,0)` }
      if (scrivi(10, to)) { rg.style.opacity = to.toFixed(3); testa.current!.style.opacity = to.toFixed(3); rg.style.visibility = to > 0.001 ? '' : 'hidden' }
      for (let k = 0; k < 5; k++) {
        const kk = dolce(tratto(t, 0.78 + k * 0.018, 0.83 + k * 0.018))
        if (scrivi(11 + k, kk)) parole[k].style.transform = `translate3d(0,${((1 - kk) * 105).toFixed(1)}%,0)`
      }
      const fb = tratto(t, 0.87, 0.92)
      if (scrivi(16, fb)) {
        const iv = invito.current!.style
        iv.opacity = fb.toFixed(3); iv.transform = `translate3d(0,${((1 - fb) * 16).toFixed(1)}px,0)`
        iv.pointerEvents = fb > 0.3 ? '' : 'none'                    // invisibile non si tocca (resta raggiungibile da tastiera)
      }
    }

    // --- la tela
    const proietta = (da: number, a: number, cyw: number, syw: number, cp: number, sp: number, sx: number, sy: number, sc: number) => {
      for (let i = da; i < a; i++) {
        const x = WX[i], y = WY[i] - 0.36, z = WZ[i]
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw
        const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp
        VX[i] = x1; VY[i] = y2; VZ[i] = z2
        const k = 7 / (7 - z2)
        X[i] = sx + sc * x1 * k; Y[i] = sy - sc * y2 * k
      }
    }
    const area = (q: readonly number[], o: number) => {
      let a = 0
      for (let i = 0; i < q.length; i++) { const p = o + q[i], r = o + q[(i + 1) % q.length]; a += X[p] * Y[r] - X[r] * Y[p] }
      return a
    }
    const lambert = (a: number, b: number, d: number) => {
      const ax = VX[b] - VX[a], ay = VY[b] - VY[a], az = VZ[b] - VZ[a], bx = VX[d] - VX[a], by = VY[d] - VY[a], bz = VZ[d] - VZ[a]
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
      return Math.max(0, (nx * LX + ny * LY + nz * LZ) / (Math.hypot(nx, ny, nz) * LN || 1))
    }
    let fiocoG = 1
    const grigio = (g: number) => { const v = Math.round(lim(g * fiocoG) * 255); ox.fillStyle = `rgb(${v},${v},${v})` }
    const poli = (q: readonly number[], o: number) => {
      ox.beginPath(); ox.moveTo(X[o + q[0]], Y[o + q[0]])
      for (let i = 1; i < q.length; i++) ox.lineTo(X[o + q[i]], Y[o + q[i]])
      ox.closePath()
    }
    const faccia = (q: readonly number[], o: number, base: number, luce: number) => {
      if (area(q, o) >= 0) return false
      grigio(base + luce * lambert(o + q[0], o + q[1], o + q[2])); poli(q, o); ox.fill(); return true
    }
    // spigoli: si accumulano in un solo tracciato e si tirano con un solo stroke
    const spigoli = (q: readonly number[], o: number) => {
      cx.moveTo(X[o + q[0]], Y[o + q[0]])
      for (let i = 1; i < q.length; i++) cx.lineTo(X[o + q[i]], Y[o + q[i]])
      cx.closePath()
    }
    const linea = (a: number, b: number) => { cx.moveTo(X[a], Y[a]); cx.lineTo(X[b], Y[b]) }

    // --- il fondo: caratteri tenui, ridisegnati solo con la scena. Polvere quasi ferma (chiedi), un fascio che scorre
    // (trova), linee di costruzione e quote attorno allo scrigno (disegna), un'onda dallo scrigno che si chiude (consegna).
    const POLVERE = '.·:', FASCIO = ':;|!', ONDA = '~-=°'
    const fondo = (t: number, u: number, bx0: number, by0: number, bx1: number, by1: number, ax0: number, ay0: number, ax1: number, ay1: number) => {
      if (!fCol) return
      const fine = fermo ? 1 : tratto(t, 0.8, 0.9)
      const wT = fermo ? 0 : 1 - tratto(Math.abs(u - 1), 0.4, 0.85), wD = fermo ? 0 : S[COSTR]
      const bxp = (fermo ? -1 : tratto(u, 0.55, 1.45)) * (Ws + 12 * fW) - 6 * fW
      const pD = tratto(t, 0.41, 0.47)
      const onda = fermo ? 0 : tratto(t, SCATTO, SCATTO + 0.11), rO = onda * Math.hypot(Ws, Hs) * 0.75, aO = 1 - onda
      const cxB = (bx0 + bx1) / 2, cyB = (by0 + by1) / 2
      // le quote stanno attorno all'anello, corte e tenui: non attraversano lo schermo
      const rT = Math.round(ay0 / fH) - 1, rB = Math.round(ay1 / fH) + 1, cL = Math.round(ax0 / fW) - 2, cR = Math.round(ax1 / fW) + 2
      const spanD = pD * 8
      const dens = 0.035 + 0.025 * fine
      // senza fascio, quote né onda resta solo la polvere: dipende dalla sola densità, si ridisegna quando cambia
      const vivo = wT > 0.01 || (wD > 0.01 && pD > 0) || (onda > 0.001 && aO > 0.02)
      const chiave = vivo ? NaN : Math.round(dens * 2e4)
      if (chiave === fondoChiave) return
      fondoChiave = chiave
      fx.setTransform(fd, 0, 0, fd, 0, 0); fx.clearRect(0, 0, Ws, Hs)
      if (fFontMesso !== fFont) { fx.font = fFont; fFontMesso = fFont }      // assegnare il font ricalcola gli stili: solo se cambia
      fx.textBaseline = 'top'
      for (let r = 0; r < fRig; r++) {
        let m1 = -1, n1 = -1, m2 = -1, n2 = -1
        const y = (r + 0.5) * fH
        for (let c = 0; c < fCol; c++) {
          const v = fRnd[r * fCol + c], x = (c + 0.5) * fW
          let a = ' ', b = ' '
          if (v < dens) a = POLVERE[Math.floor(v / dens * 3)]
          if (wT > 0.01) {
            const d = x - bxp
            if (Math.abs(d) < 2 * fW && v < 0.55 * wT) b = FASCIO[Math.floor(v * 7) % 4]
            else if (d < 0 && d > -16 * fW && v < 0.22 * wT * (1 + d / (16 * fW))) a = FASCIO[Math.floor(v * 11) % 4]
          }
          if (wD > 0.01 && pD > 0) {
            const vic = Math.abs(c - (cL + cR) / 2) <= spanD / 2 + (cR - cL) / 2, vicV = Math.abs(r - (rT + rB) / 2) <= spanD / 2 + (rB - rT) / 2
            if ((r === rT || r === rB) && vic && v < 0.25 + 0.75 * wD) a = (c - cL) % 4 === 0 ? '+' : '-'
            else if ((c === cL || c === cR) && vicV && v < 0.25 + 0.75 * wD) a = (r - rT) % 3 === 0 ? '+' : '|'
          }
          if (onda > 0.001 && aO > 0.02) {
            const dd = Math.hypot(x - cxB, (y - cyB) * 1.1) - rO
            if (Math.abs(dd) < fW * 1.2 && v < 0.75) b = ONDA[Math.floor(v * 13) % 4]
            else if (dd < 0 && dd > -fW * 6 && v < 0.2 * aO) a = ONDA[Math.floor(v * 17) % 4]
          }
          const a1 = b !== ' ' ? ' ' : a
          fA[c] = a1; fB[c] = b
          if (a1 !== ' ') { if (m1 < 0) m1 = c; n1 = c }
          if (b !== ' ') { if (m2 < 0) m2 = c; n2 = c }
        }
        // ogni riga tagliata ai suoi bordi occupati (i caratteri hanno avanzamento fW: stessa posizione)
        let z = ''
        if (m1 >= 0) for (let c = m1; c <= n1; c++) z += fA[c]
        fR1[r] = z; fX1[r] = m1; z = ''
        if (m2 >= 0) for (let c = m2; c <= n2; c++) z += fB[c]
        fR2[r] = z; fX2[r] = m2
      }
      fx.fillStyle = LUCE; fx.globalAlpha = 0.13
      for (let r = 0; r < fRig; r++) if (fR1[r]) fx.fillText(fR1[r], fX1[r] * fW, r * fH)
      fx.fillStyle = ORO; fx.globalAlpha = 0.3 * Math.max(wT, aO * (onda > 0 ? 1 : 0))
      if (fx.globalAlpha > 0.005) for (let r = 0; r < fRig; r++) if (fR2[r]) fx.fillText(fR2[r], fX2[r] * fW, r * fH)
      fx.globalAlpha = 1
    }

    const disegna = (t: number) => {
      if (!righe) return
      const u = fermo ? 4.3 : posizione(t)
      scena(fermo ? 1 : t, u)
      if (fermo) { S[ANG] = 0; S[LAMPO] = 0; S[NASTRO] = 1; S[SIGILLO] = 1; S[FILTRA] = 1; S[SP] = 1; S[PUNTO] = 0 }
      // il dito (telefono): apre o chiude il coperchio; nastro e sigillo restano solo a scrigno chiuso
      if (peso > 0) S[ANG] = S[ANG] * (1 - peso) + manoAng * peso
      if (lampoMano > 0) S[LAMPO] = Math.max(S[LAMPO], lampoMano)
      { const chiuso = 1 - lim(S[ANG] / 0.12); S[NASTRO] *= chiuso; S[SIGILLO] *= chiuso; S[FILTRA] *= 1 - lim(S[ANG] / 0.3) }
      const ang = S[ANG], aperto = lim(ang / 0.9), sp = S[SP], pietra = S[PIETRA], anello = S[ANELLO]
      const vedo = tratto(ang, 0.3, 0.95)                         // quanto si vede dentro (il coperchio non copre)

      // coperchio: ruota attorno alla cerniera (y .62, z -.72)
      const ca = Math.cos(ang), sa = Math.sin(ang)
      for (let i = 0; i < 16; i++) {
        const dy = COPERCHIO[i * 3 + 1] - 0.46, dz = COPERCHIO[i * 3 + 2] + 0.72
        metti(IL + i, COPERCHIO[i * 3], 0.46 + dy * ca + dz * sa, -0.72 - dy * sa + dz * ca)
      }
      // pietra: brillante tondo, cintura R, corona 0.3R, tavola 0.57R, padiglione 0.86R
      const R = 0.19, gy = 0.79 + 0.16 * S[ALZA], gi = S[GIRO], cresce = 0.35 + 0.65 * pietra
      for (let k = 0; k < 16; k++) { const a = gi + k * Math.PI / 8; metti(IS + k, Math.cos(a) * R * cresce, gy, Math.sin(a) * R * cresce) }
      for (let k = 0; k < 8; k++) { const a = gi + k * Math.PI / 4 + Math.PI / 8; metti(IS + 16 + k, Math.cos(a) * R * 0.57 * cresce, gy + 0.3 * R * cresce, Math.sin(a) * R * 0.57 * cresce) }
      metti(IS + 24, 0, gy - 0.86 * R * cresce, 0)
      // anello nel piano x-y, dentro la fessura
      // il gambo: una fascia che si allarga salendo verso le spalle, dove si sdoppia (finestra a goccia) e poi si apre
      for (let k = 0; k < NR; k++) {
        const a = Math.PI / 2 + k / NR * Math.PI * 2, d = Math.min(k, NR - k), sh = 1 - dolce(tratto(d, KS, KW + 6))
        const pu = Math.sqrt(tratto(d, KS - 3.5, KS)), rm = 0.2245                      // sopra KS la fascia si chiude a punta: ne escono le nervature
        const ro = rm + (0.235 + 0.02 * sh - rm) * pu, ri = rm + (0.2 - 0.006 * sh - rm) * pu
        metti(IR + k, Math.cos(a) * ro, 0.42 + Math.sin(a) * ro, 0)
        metti(IR + NR + k, Math.cos(a) * ri, 0.42 + Math.sin(a) * ri, 0)
      }
      for (let lato = 0; lato < 2; lato++) for (let i = 0; i < NW; i++) {
        const h = NW / 2, q = i < h ? i / (h - 1) : 1 - (i - h) / (h - 1), dd = KS + 1 + q * (KW - KS - 1)
        const a = Math.PI / 2 + (lato ? -1 : 1) * dd / NR * Math.PI * 2, sh = 1 - dolce(tratto(dd, KS, KW + 6))
        const rm = 0.2175 + 0.007 * sh, w = 0.0105 * Math.pow(Math.sin(Math.PI * q), 0.7) * Math.pow(1 - q, 0.35) * (i < h ? 1 : -1)
        metti(IW + lato * NW + i, Math.cos(a) * (rm + w), 0.42 + Math.sin(a) * (rm + w), 0)
      }
      // la testa: il gambo, prima della cima, si divide in tre nervature per lato che salgono a fasciare la pietra
      // (davanti, al centro, dietro): tra l'una e l'altra restano finestre a goccia. La punta piega sulla corona.
      for (let k = 0; k < 6; k++) {
        const lato = k < 3 ? 1 : -1, j = k % 3, a0 = Math.PI / 2 - lato * KS / NR * Math.PI * 2
        const r0 = 0.224 + (j - 1) * 0.011, p0x = Math.cos(a0) * r0, p0y = 0.42 + Math.sin(a0) * r0, tx = -Math.sin(a0) * lato, ty = Math.cos(a0) * lato
        const az = lato > 0 ? (j - 1) * 0.95 : Math.PI - (j - 1) * 0.95, ex = Math.cos(az) * R * 1.05, ez = Math.sin(az) * R * 1.05
        const c1x = p0x + tx * 0.035, c1y = p0y + 0.07, c1z = ez * 0.55
        const c2x = ex * 1.18, c2y = gy - 0.55 * R, c2z = ez * 1.25
        for (let i = 0; i < NPR - 3; i++) {
          const q = i / (NPR - 4), m = 1 - q, b0 = m * m * m, b1 = 3 * m * m * q, b2 = 3 * m * q * q, b3 = q * q * q
          metti(IP + k * NPR + i, b0 * p0x + b1 * c1x + b2 * c2x + b3 * ex, b0 * p0y + b1 * c1y + b2 * c2y + b3 * gy, b1 * c1z + b2 * c2z + b3 * ez)
        }
        for (let i = 1; i <= 3; i++) {                              // la punta: si piega sulla corona e si assottiglia
          const q = i / 3, rr = 1.05 - 0.22 * q, yy = gy + 0.17 * R * Math.sin(q * Math.PI / 2)
          metti(IP + k * NPR + NPR - 4 + i, Math.cos(az) * R * rr, yy, Math.sin(az) * R * rr)
        }
      }
      for (let k = 0; k < NK; k++) {
        const a = k / NK * Math.PI * 2
        metti(IK + k, Math.cos(a) * 0.34, gy, Math.sin(a) * 0.34)
        metti(IK + NK + k, 0, 0.52 + Math.cos(a) * 0.34, Math.sin(a) * 0.34)
      }

      // camera di tre quarti, dall'alto; l'astuccio scende e cresce un poco alla fine
      const zoom = fermo ? 0 : S[ZOOM]
      const yaw = -0.62 + 0.18 * dolce(tratto(t, 0, 0.86)) + (fermo ? 0 : S[ORBITA]), p = 0.5
      // alla fine lo scrigno sale verso il tasto; sul telefono cresce anche, per non lasciare vuoto sotto
      const piccolo = Ws < 820 && !fermo
      const scala = scala0 * (piccolo ? 1 + 0.22 * sp : 1 - 0.06 * sp)
      const sx = Ws / 2 - ox0, sy = (fermo ? Hs - Math.min(Math.max(300, innerHeight * 0.48), 520) * 0.5     // meno movimento: al centro del margine basso
        : Hs * (0.7 + (piccolo ? 0.025 : telefono ? 0.05 : 0.03) * sp)) - oy0
      // aperto a mano su computer: lo scrigno scende e si stringe quanto serve perché il coperchio si alzi tutto sotto il tasto
      const fm = manoGiu || manoK < 1 ? peso * lim(manoAng / manoApre) : 0, km = 1 - (1 - manoK) * dolce(fm)
      const syM = sy + manoGiu * dolce(fm) + manoFondo * (1 - km), scalaM = scala * km
      camC = Math.cos(yaw); camS = Math.sin(yaw); camP = Math.cos(p); camQ = Math.sin(p); camX = sx; camY = sy; camK = scala
      proietta(0, NV, camC, camS, camP, camQ, sx, syM, scalaM)
      // zoom: si ingrandisce attorno al centro dell'anello, che va verso il centro basso dello schermo
      let Z = 1
      if (zoom > 0.001) {
        const zk = Math.max(1, Math.min((telefono ? 0.46 : 0.53) * Hs, 1.6 * Ws) / (0.86 * scalaM))
        Z = 1 + zoom * (zk - 1)
        const px = X[IFU], py = Y[IFU], fX = px + (Ws / 2 - px) * zoom, fY = py + (Hs * (telefono ? 0.62 : 0.7) - py) * zoom
        for (let i = 0; i < NV; i++) { X[i] = fX + (X[i] - px) * Z; Y[i] = fY + (Y[i] - py) * Z }
      }
      const scalaV = scalaM * Z, fioco = 1 - 0.55 * zoom          // nello zoom lo scrigno resta in penombra, l'anello no
      if (piccolo) {                                              // l'invito «Tocca» segue il fondo dello scrigno
        let mx = 0, my = -1e9
        for (let i = 0; i < 4; i++) { mx += X[IB + i]; my = Math.max(my, Y[IB + i]) }
        const hx = Math.round(ox0 + mx / 4), hy = Math.min(Hs - 28, Math.round(oy0 + my + 16))
        if (hx !== invX || hy !== invY) { invX = hx; invY = hy; invitoTocca.current!.style.transform = `translate3d(${hx}px,${hy}px,0) translateX(-50%)` }
      }

      // ===== riempimento in caratteri, sulla tela di servizio (una cella = un pixel)
      // si lavora solo nel riquadro che lo scrigno occupa davvero (astuccio, coperchio, cuscino, pietra e il suo alone):
      // fuori non si riempie nulla, quindi niente da pulire, leggere o comporre
      let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9
      for (let i = IB; i < IS + 25; i++) { const x = X[i], y = Y[i]; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y }
      const aloneR = scalaV * 0.75 + 2                                // l'alone non supera mai questo raggio (vedi luceI sotto)
      { const ax = (X[IS] + X[IS + 8]) / 2, ay = (Y[IS] + Y[IS + 8]) / 2
        bx0 = Math.min(bx0, ax - aloneR, X[ILP] - aloneR); bx1 = Math.max(bx1, ax + aloneR, X[ILP] + aloneR)
        by0 = Math.min(by0, ay - aloneR, Y[ILP] - aloneR); by1 = Math.max(by1, ay + aloneR, Y[ILP] + aloneR) }
      const q0 = Math.max(0, Math.floor(bx0 / cw) - 1), q1 = Math.min(col, Math.ceil(bx1 / cw) + 1)
      const r0 = Math.max(0, Math.floor(by0 / ch) - 1), r1 = Math.min(righe, Math.ceil(by1 / ch) + 1)
      const qW = q1 - q0, rH = r1 - r0
      ox.setTransform(1, 0, 0, 1, 0, 0); ox.globalCompositeOperation = 'source-over'
      ox.fillStyle = '#000'; if (qW > 0 && rH > 0) ox.fillRect(q0, r0, qW, rH)
      ox.setTransform(1 / cw, 0, 0, 1 / ch, 0, 0)
      fiocoG = fioco
      const dietro = ang > 1.15
      const coperchioPieno = () => {
        for (let i = 0; i < L_FACCE.length; i++) faccia(L_FACCE[i], IL, i === L_FODERA ? 0.1 + 0.2 * aperto : i === 8 ? 0.1 : 0.07, i === L_FODERA ? 0.1 : 0.3)
      }
      if (dietro) coperchioPieno()
      // a coperchio chiuso l'interno è tutto coperto dalle pareti e dal coperchio: non si riempie (stesso risultato)
      const dentro = ang > 0.001
      if (dentro) for (const q of B_DENTRO) faccia(q, IB, 0.05 + 0.1 * aperto, 0.1)
      // cuscino, dal fondo verso chi guarda
      if (dentro) for (let j = 0; j < NZC - 1; j++) for (let i = 0; i < NXC - 1; i++) {
        const a = IC + i * NZC + j, b = a + 1, d = a + NZC + 1, e = a + NZC
        grigio(0.1 + 0.46 * lambert(a, b, d))
        ox.beginPath(); ox.moveTo(X[a], Y[a]); ox.lineTo(X[b], Y[b]); ox.lineTo(X[d], Y[d]); ox.lineTo(X[e], Y[e]); ox.closePath(); ox.fill()
      }
      // luce dentro: prima il punto sul cuscino, poi la pietra
      const luceI = (S[PUNTO] * 0.7 + pietra * 0.9) * vedo
      if (luceI > 0.01 && dentro) {
        const lp = pietra > 0.05 ? IS + 24 : ILP, Rg = scalaV * (0.25 + 0.5 * pietra) / (1 + 0.6 * zoom)
        const lxp = pietra > 0.05 ? (X[IS] + X[IS + 8]) / 2 : X[lp], lyp = pietra > 0.05 ? (Y[IS] + Y[IS + 8]) / 2 : Y[lp]
        ox.globalCompositeOperation = 'lighter'; ox.globalAlpha = lim(luceI)
        ox.drawImage(alone, lxp - Rg, lyp - Rg, Rg * 2, Rg * 2)
        ox.globalAlpha = 1; ox.globalCompositeOperation = 'source-over'
      }
      for (const q of B_FUORI) faccia(q, IB, 0.06, 0.26)
      for (const q of B_BORDO) faccia(q, IB, 0.12, 0.3)
      if (!dietro) coperchioPieno()
      // la pietra in caratteri: tavola e faccette della corona, chiare dove la luce le prende
      fiocoG = 1
      if (pietra > 0.05 && vedo > 0.01 && ang > 0.3) {
        const fac = (a: number, b: number, d: number, base: number) => {
          const ax = VX[b] - VX[a], ay = VY[b] - VY[a], az = VZ[b] - VZ[a], bx = VX[d] - VX[a], by = VY[d] - VY[a], bz = VZ[d] - VZ[a]
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
          const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn
          if (ny < 0) { nx = -nx; ny = -ny; nz = -nz }
          const dif = Math.max(0, (nx * LX + ny * LY + nz * LZ) / LN), spe = Math.max(0, (nx * HX + ny * HY + nz * HZ) / HN) ** 16
          grigio((base + 0.4 * dif + 0.6 * spe) * pietra * vedo)
          ox.beginPath(); ox.moveTo(X[a], Y[a]); ox.lineTo(X[b], Y[b]); ox.lineTo(X[d], Y[d]); ox.closePath(); ox.fill()
        }
        for (let k = 0; k < 8; k++) {
          const tk = IS + 16 + k, tn = IS + 16 + (k + 1) % 8, g0 = IS + 2 * k, g1 = IS + (2 * k + 1) % 16, g2 = IS + (2 * k + 2) % 16
          fac(g0, g1, tk, 0.22); fac(g1, g2, tn, 0.22); fac(tk, tn, g1, 0.3)
        }
        grigio((0.34 + 0.3 * (0.5 + 0.5 * Math.sin(S[GIRO] * 3))) * pietra * vedo)
        ox.beginPath(); ox.moveTo(X[IS + 16], Y[IS + 16]); for (let k = 1; k < 8; k++) ox.lineTo(X[IS + 16 + k], Y[IS + 16 + k]); ox.closePath(); ox.fill()
      }

      // dai pixel ai caratteri: tre strati, una fillText per riga e per colore
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, tw, thh)
      if (fontMesso !== font) { cx.font = font; fontMesso = font }
      cx.textBaseline = 'top'; cx.textAlign = 'left'
      const dati = qW > 0 && rH > 0 ? ox.getImageData(q0, r0, qW, rH).data : null
      // nello zoom pieno le righe sopra le scritte verrebbero cancellate subito dopo (vedi sotto): non si scrivono
      const rSu = !fermo && zoom >= 0.25 ? Math.min(r1, Math.max(r0, Math.floor((zonaTesto + 4) / ch) - 1)) : r0
      if (dati) for (let r = rSu; r < r1; r++) {
        let a1 = -1, b1 = -1, a2 = -1, b2 = -1, a3 = -1, b3 = -1
        const rb = (r - r0) * qW - q0
        for (let q = q0; q < q1; q++) {
          const l = dati[(rb + q) * 4] / 255
          s1[q] = ' '; s2[q] = ' '; s3[q] = ' '
          if (l < 0.04) continue
          const car = RAMPA[1 + Math.min(RAMPA.length - 2, Math.floor(l * (RAMPA.length - 1)))]
          if (l > 0.7) { s3[q] = car; if (a3 < 0) a3 = q; b3 = q }
          else if (l > 0.36) { s2[q] = car; if (a2 < 0) a2 = q; b2 = q }
          else { s1[q] = car; if (a1 < 0) a1 = q; b1 = q }
        }
        const y = r * ch
        let z = ''
        if (a1 >= 0) { for (let q = a1; q <= b1; q++) z += s1[q]; cx.fillStyle = ORO; cx.globalAlpha = 0.24; cx.fillText(z, a1 * cw, y); z = '' }
        if (a2 >= 0) { for (let q = a2; q <= b2; q++) z += s2[q]; cx.fillStyle = ORO; cx.globalAlpha = 0.42; cx.fillText(z, a2 * cw, y); z = '' }
        if (a3 >= 0) { for (let q = a3; q <= b3; q++) z += s3[q]; cx.fillStyle = LUCE; cx.globalAlpha = 0.85; cx.fillText(z, a3 * cw, y) }
      }

      // ===== spigoli a linee sottili
      cx.lineJoin = 'round'; cx.lineCap = 'round'
      const coperchioLinee = () => {
        cx.beginPath()
        for (let i = 0; i < L_FACCE.length; i++) if (area(L_FACCE[i], IL) < 0) spigoli(L_FACCE[i], IL)
        cx.globalAlpha = 0.5 * fioco; cx.strokeStyle = ORO; cx.lineWidth = 1; cx.stroke()
        if (area(L_PANNELLO, IL) < 0 && aperto > 0.05) {
          cx.beginPath(); spigoli(L_PANNELLO, IL); cx.globalAlpha = 0.3 * aperto; cx.stroke()
        }
      }
      if (dietro) coperchioLinee()
      // bocca dell'astuccio e fessura del cuscino
      cx.beginPath(); for (const q of B_DENTRO) if (area(q, IB) < 0) spigoli(q, IB)
      cx.globalAlpha = 0.3 * vedo; cx.strokeStyle = ORO; cx.lineWidth = 1; cx.stroke()
      if (vedo > 0.01) {
        // il cuscino: poche curve di livello lungo la larghezza, la fessura più scura
        cx.beginPath()
        for (let j = 1; j < NZC - 1; j++) {
          if (j === 6) continue
          for (let i = 0; i < NXC; i++) { const k = IC + i * NZC + j; if (i) cx.lineTo(X[k], Y[k]); else cx.moveTo(X[k], Y[k]) }
        }
        cx.globalAlpha = 0.2 * vedo * fioco; cx.strokeStyle = ORO; cx.lineWidth = 0.8; cx.stroke()
        cx.beginPath()
        for (let i = 0; i < NXC; i++) { const k = IC + i * NZC + 6; if (i) cx.lineTo(X[k], Y[k]); else cx.moveTo(X[k], Y[k]) }
        cx.globalAlpha = 0.85 * vedo; cx.strokeStyle = '#050403'; cx.lineWidth = 2.2; cx.stroke()
      }

      // il pezzo: anello, griffe, cerchi di costruzione, pietra, riflessi
      const pz = vedo
      if (pz > 0.01) {
        if (S[COSTR] > 0.01) {
          cx.setLineDash(TRATTO_COSTR); cx.beginPath()
          for (let h = 0; h < 2; h++) { const o = IK + h * NK; cx.moveTo(X[o], Y[o]); for (let k = 1; k <= NK; k++) cx.lineTo(X[o + k % NK], Y[o + k % NK]) }
          cx.globalAlpha = 0.45 * S[COSTR] * pz; cx.strokeStyle = LUCE; cx.lineWidth = 0.8; cx.stroke(); cx.setLineDash(PIENO)
        }
        if (anello > 0.01) {
          // il gambo: fascia piena tra i due bordi, che cresce dalla spalla verso il basso fino alla fessura del cuscino
          const n = KS + Math.round(anello * (NR / 2 - KS)), wz = 1 + 0.7 * zoom
          cx.lineJoin = 'round'; cx.lineCap = 'round'
          for (let vv = 0; vv < 2; vv++) {
            const verso = vv ? -1 : 1, idx = IDX
            let ni = 0
            for (let k = KS - 3; k <= n; k++) { const i = ((verso * k) % NR + NR) % NR; if (WY[IR + i] < 0.3) break; idx[ni++] = i }
            if (ni < 2) continue
            cx.beginPath(); cx.moveTo(X[IR + idx[0]], Y[IR + idx[0]])
            for (let m = 0; m < ni; m++) cx.lineTo(X[IR + idx[m]], Y[IR + idx[m]])
            for (let m = ni - 1; m >= 0; m--) cx.lineTo(X[IR + NR + idx[m]], Y[IR + NR + idx[m]])
            cx.closePath(); cx.globalAlpha = 0.2 * pz; cx.fillStyle = ORO; cx.fill()
            cx.beginPath()
            for (let h = 0; h < 2; h++) { const o = IR + h * NR; cx.moveTo(X[o + idx[0]], Y[o + idx[0]]); for (let m = 0; m < ni; m++) cx.lineTo(X[o + idx[m]], Y[o + idx[m]]) }
            cx.globalAlpha = 0.95 * pz; cx.strokeStyle = ORO; cx.lineWidth = 1.3 * wz; cx.stroke()
            // dove il gambo si sdoppia: una finestra a goccia, chiusa
            if (ni > KW - KS + 3) {
              const o = IW + vv * NW
              cx.beginPath(); cx.moveTo(X[o], Y[o]); for (let i = 1; i < NW; i++) cx.lineTo(X[o + i], Y[o + i]); cx.closePath()
              cx.globalAlpha = 0.9 * pz; cx.fillStyle = '#060504'; cx.fill(); cx.lineWidth = 0.9 * wz; cx.stroke()
            }
          }
          const gr = tratto(anello, 0.4, 1)
          if (gr > 0.01) {
            // le nervature crescono dal gambo verso la pietra: lo spessore cala con continuità dalla radice alla punta
            const fin = gr * (NPR - 1)
            cx.globalAlpha = 0.95 * pz; cx.strokeStyle = ORO
            for (let k = 0; k < 6; k++) {
              const o = IP + k * NPR
              for (let i = 0; i < fin && i < NPR - 1; i++) {
                const f = Math.min(1, fin - i), q = i / (NPR - 1)
                cx.beginPath(); cx.moveTo(X[o + i], Y[o + i]); cx.lineTo(X[o + i] + (X[o + i + 1] - X[o + i]) * f, Y[o + i] + (Y[o + i + 1] - Y[o + i]) * f)
                cx.lineWidth = (2.3 - 1.5 * q) * wz; cx.stroke()
              }
            }
            if (zoom > 0.2) {                                         // un filo di luce sul dorso delle nervature
              cx.beginPath()
              for (let k = 0; k < 6; k++) { const o = IP + k * NPR, m = Math.floor(fin); cx.moveTo(X[o], Y[o]); for (let i = 1; i <= m && i < NPR; i++) cx.lineTo(X[o + i], Y[o + i]) }
              cx.globalAlpha = 0.4 * zoom * pz; cx.strokeStyle = LUCE; cx.lineWidth = 0.7; cx.stroke()
            }
          }
          cx.lineCap = 'butt'
        }
        if (pietra > 0.01) {
          cx.beginPath()
          for (let k = 0; k < 8; k++) {
            const tk = IS + 16 + k, tn = IS + 16 + (k + 1) % 8, g0 = IS + 2 * k, g1 = IS + (2 * k + 1) % 16, g2 = IS + (2 * k + 2) % 16
            linea(tk, tn); linea(tk, g1); linea(g0, tk); linea(g2, tk)
            linea(g0, g1); linea(g1, g2); linea(g0, IS + 24)
          }
          cx.globalAlpha = 0.85 * pietra * pz; cx.strokeStyle = LUCE; cx.lineWidth = 0.9; cx.stroke()
          // riflessi: le faccette della corona che rimandano la luce verso chi guarda
          cx.globalCompositeOperation = 'lighter'
          for (let k = 0; k < 8; k++) {
            const tk = IS + 16 + k, tn = IS + 16 + (k + 1) % 8, g1 = IS + (2 * k + 1) % 16
            const ax = VX[tn] - VX[tk], ay = VY[tn] - VY[tk], az = VZ[tn] - VZ[tk], bx = VX[g1] - VX[tk], by = VY[g1] - VY[tk], bz = VZ[g1] - VZ[tk]
            let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
            const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn
            if (ny < 0) { nx = -nx; ny = -ny; nz = -nz }
            const b = Math.max(0, (nx * HX + ny * HY + nz * HZ) / HN) ** 24
            if (b > 0.25) {
              const L = (telefono ? 18 : 30) * (0.5 + b) * pietra
              cx.globalAlpha = lim(b) * pietra * pz
              cx.drawImage(stella, (X[tk] + X[tn] + X[g1]) / 3 - L / 2, (Y[tk] + Y[tn] + Y[g1]) / 3 - L / 2, L, L)
            }
          }
          // raggi quando la pietra arriva
          if (S[RAGGI] > 0.01) {
            const cxp = (X[IS] + X[IS + 8]) / 2, cyp = (Y[IS] + Y[IS + 8]) / 2
            cx.beginPath()
            for (let k = 0; k < 12; k++) {
              const a = gi * 0.7 + k * Math.PI / 6, r0 = scalaV * 0.22, r1 = scalaV * (0.42 + 0.3 * ((k * 7) % 5) / 4) * S[RAGGI]
              cx.moveTo(cxp + Math.cos(a) * r0, cyp + Math.sin(a) * r0); cx.lineTo(cxp + Math.cos(a) * (r0 + r1), cyp + Math.sin(a) * (r0 + r1))
            }
            cx.globalAlpha = 0.25 * S[RAGGI] * pz; cx.strokeStyle = LUCE; cx.lineWidth = 0.8; cx.stroke()
          }
          cx.globalCompositeOperation = 'source-over'
        }
        if (S[PUNTO] > 0.01) {
          const L = (telefono ? 50 : 80) * S[PUNTO]
          cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = S[PUNTO] * pz
          cx.drawImage(stella, X[ILP] - L / 2, Y[ILP] - L / 2, L, L); cx.globalCompositeOperation = 'source-over'
        }
      }
      // fuori: pareti e bordo
      cx.beginPath()
      for (const q of B_FUORI) if (area(q, IB) < 0) spigoli(q, IB)
      for (const q of B_BORDO) if (area(q, IB) < 0 && ang > 0.02) spigoli(q, IB)
      cx.globalAlpha = 0.55 * fioco; cx.strokeStyle = ORO; cx.lineWidth = 1; cx.stroke()
      if (!dietro) coperchioLinee()

      // nastro e sigillo con la R
      if (S[NASTRO] > 0.01) {
        cx.beginPath()
        const nv = Math.max(2, Math.round(S[NASTRO] * NNV))
        for (let c = 0; c < 4; c++) { const o = IN + c * NNV; cx.moveTo(X[o], Y[o]); for (let i = 1; i < nv; i++) cx.lineTo(X[o + i], Y[o + i]) }
        if (S[NASTRO] > 0.9) for (let c = 0; c < 2; c++) {
          const o = IN + 4 * NNV + c * NNG
          if (area(B_FUORI[c ? 3 : 1], IB) >= 0) continue                       // il fianco nascosto non si disegna
          cx.moveTo(X[o], Y[o]); for (let i = 1; i < NNG; i++) cx.lineTo(X[o + i], Y[o + i])
        }
        cx.globalAlpha = 0.75 * S[NASTRO]; cx.strokeStyle = ORO; cx.lineWidth = 1.2; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.stroke(); cx.lineCap = 'butt'
      }
      if (S[SIGILLO] > 0.01) {
        const k0 = S[SIGILLO]
        cx.beginPath(); cx.moveTo(X[IG_], Y[IG_]); for (let k = 1; k <= NSG; k++) cx.lineTo(X[IG_ + k % NSG], Y[IG_ + k % NSG]); cx.closePath()
        cx.globalAlpha = 0.92 * k0; cx.fillStyle = '#0B0905'; cx.fill()
        cx.globalAlpha = k0; cx.strokeStyle = ORO; cx.lineWidth = 1.4; cx.stroke()
        cx.beginPath(); cx.moveTo(X[IRR], Y[IRR]); for (let k = 1; k < 7; k++) cx.lineTo(X[IRR + k], Y[IRR + k]); cx.moveTo(X[IRR + 7], Y[IRR + 7]); cx.lineTo(X[IRR + 8], Y[IRR + 8])
        cx.lineWidth = 1.6; cx.strokeStyle = LUCE; cx.stroke()
      }

      // luce dalla fessura: lampo alla chiusura, poi una luce che filtra
      // mentre il coperchio scende la luce dell'anello si stringe nella fessura (più sottile, più intensa)
      const stretta = ang > 0 && ang < 0.6 ? lim(ang / 0.03) * (1 - ang / 0.6) : 0
      const fess = Math.max(S[LAMPO], 0.55 * S[FILTRA], stretta * 0.9)
      if (fess > 0.01) {
        cx.globalCompositeOperation = 'lighter'
        const largo = ang > 0 ? 0.35 + 1.1 * lim(ang / 0.6) : 1
        for (let pp = 0; pp < 3; pp++) {
          const lw = FESSURA_W[pp] * largo, al = FESSURA_A[pp]
          cx.beginPath()
          if (area(B_FUORI[0], IB) < 0) linea(IB + 4, IB + 5)
          if (area(B_FUORI[1], IB) < 0) linea(IB + 5, IB + 6)
          if (area(B_FUORI[3], IB) < 0) linea(IB + 7, IB + 4)
          cx.globalAlpha = al * fess; cx.strokeStyle = LUCE; cx.lineWidth = lw; cx.stroke()
        }
        const mx = (X[IB + 4] + X[IB + 5]) / 2, my = (Y[IB + 4] + Y[IB + 5]) / 2
        const L = (telefono ? 80 : 130) * (1 + 2.2 * S[LAMPO])
        cx.globalAlpha = lim(fess); cx.drawImage(stella, mx - L / 2, my - L / 2, L, L)
        cx.globalCompositeOperation = 'source-over'
      }
      // allo scatto un lampo corre lungo la fessura, da un capo all'altro dei lati in vista
      const corsa = S[CORSA]
      if (corsa > 0 && corsa < 1) {
        const giro = GIRO_F, lun = LUN
        if (area(B_FUORI[1], IB) < 0) { giro[0] = IB + 7; giro[1] = IB + 4; giro[2] = IB + 5; giro[3] = IB + 6 }
        else { giro[0] = IB + 6; giro[1] = IB + 7; giro[2] = IB + 4; giro[3] = IB + 5 }
        const vis0 = area(B_FUORI[3], IB) < 0 || area(B_FUORI[2], IB) < 0
        let tot = 0
        for (let i = 0; i < 3; i++) { const l = i > 0 || vis0 ? Math.hypot(X[giro[i + 1]] - X[giro[i]], Y[giro[i + 1]] - Y[giro[i]]) : 0; lun[i] = l; tot += l }
        let d = corsa * tot, px = X[giro[0]], py = Y[giro[0]]
        cx.globalCompositeOperation = 'lighter'; cx.beginPath()
        for (let i = 0; i < 3 && d > 0; i++) {
          if (!lun[i]) continue
          const f = Math.min(1, d / lun[i]), a0 = giro[i], a1 = giro[i + 1]
          px = X[a0] + (X[a1] - X[a0]) * f; py = Y[a0] + (Y[a1] - Y[a0]) * f
          cx.moveTo(X[a0], Y[a0]); cx.lineTo(px, py); d -= lun[i]
        }
        const inv = Math.sin(Math.PI * corsa)
        cx.globalAlpha = 0.5 * inv; cx.strokeStyle = LUCE; cx.lineWidth = 2.2; cx.stroke()
        const L = (telefono ? 110 : 180) * (0.6 + 0.4 * inv)
        cx.globalAlpha = inv; cx.drawImage(stella, px - L / 2, py - L / 2, L, L)
        cx.globalCompositeOperation = 'source-over'
      }
      // il sigillo si accende
      if (S[SIG_LUCE] > 0.01) {
        let gx = 0, gy2 = 0
        for (let k = 0; k < NSG; k++) { gx += X[IG_ + k]; gy2 += Y[IG_ + k] }
        gx /= NSG; gy2 /= NSG
        const L = (telefono ? 90 : 140) * (0.7 + 0.3 * S[SIG_LUCE])
        cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = S[SIG_LUCE] * 0.9
        cx.drawImage(alone, gx - L / 2, gy2 - L / 2, L, L)
        cx.beginPath(); cx.moveTo(X[IG_], Y[IG_]); for (let k = 1; k <= NSG; k++) cx.lineTo(X[IG_ + k % NSG], Y[IG_ + k % NSG])
        cx.strokeStyle = LUCE; cx.lineWidth = 1.6; cx.stroke()
        cx.globalCompositeOperation = 'source-over'
      }
      // nello zoom lo scrigno esce dai bordi: sopra le scritte in alto (parola, frase, testata) si spegne
      if (zoom > 0.001 && sfuma && !fermo) {
        cx.globalCompositeOperation = 'destination-out'; cx.globalAlpha = Math.min(1, zoom * 4); cx.fillStyle = sfuma
        cx.fillRect(0, 0, tw, zonaTesto + 24); cx.globalCompositeOperation = 'source-over'
      }
      if (piccolo && scrivi(17, zoom)) invitoTocca.current!.style.opacity = (0.85 * (1 - Math.min(1, zoom * 4))).toFixed(3)   // «Tocca» non resta sul disegno ingrandito
      cx.globalAlpha = 1
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
      for (let i = 0; i < 16; i++) { x0 = Math.min(x0, X[IB + i]); x1 = Math.max(x1, X[IB + i]); y0 = Math.min(y0, Y[IB + i]); y1 = Math.max(y1, Y[IB + i]) }
      for (let i = 0; i < NR; i += 4) if (WY[IR + i] >= 0.3) { a0 = Math.min(a0, X[IR + i]); a1 = Math.max(a1, X[IR + i]); b0 = Math.min(b0, Y[IR + i]); b1 = Math.max(b1, Y[IR + i]) }
      for (let i = 0; i < 25; i++) { a0 = Math.min(a0, X[IS + i]); a1 = Math.max(a1, X[IS + i]); b0 = Math.min(b0, Y[IS + i]); b1 = Math.max(b1, Y[IS + i]) }
      fondo(t, u, x0 + ox0, y0 + oy0, x1 + ox0, y1 + oy0, a0 + ox0, b0 + oy0, a1 + ox0, b1 + oy0)
    }

    // l'ultima camera usata (senza zoom): serve a sapere fin dove sale il coperchio aperto a mano
    let camC = 1, camS = 0, camP = 1, camQ = 0, camX = 0, camY = 0, camK = 100
    const altoCoperchio = (a: number) => {
      const ca = Math.cos(a), sa = Math.sin(a)
      let m = 1e9
      for (let i = 0; i < 16; i++) {
        const dy = COPERCHIO[i * 3 + 1] - 0.46, dz = COPERCHIO[i * 3 + 2] + 0.72, x = COPERCHIO[i * 3]
        const y = 0.46 + dy * ca + dz * sa - 0.36, z = -0.72 - dy * sa + dz * ca
        const z1 = -x * camS + z * camC, y2 = y * camP - z1 * camQ, z2 = y * camQ + z1 * camP
        m = Math.min(m, camY - camK * y2 * 7 / (7 - z2))
      }
      return m + oy0
    }
    // --- tocco o clic sullo scrigno (telefono e computer): una piccola animazione, poi il ciclo si ferma
    let lampoMano = 0, tTap = 0, giroA = 0, aDa = 0, aA = 0, aT = 0, lT = 0, rT = 0, rilascio = false
    const vai = (ora: number) => {
      let ancora = false
      if (aT) { const k = lim((ora - aT) / 650); manoAng = aDa + (aA - aDa) * dolce(k); if (k < 1) ancora = true; else { aT = 0; if (aA === 0) lT = ora } }
      if (lT) { lampoMano = 1 - lim((ora - lT) / 750); if (lampoMano > 0) ancora = true; else lT = 0 }
      if (rilascio) { peso = 1 - lim((ora - rT) / 450); if (peso > 0) ancora = true; else { rilascio = false; aT = 0 } }
      disegna(tt)
      giroA = ancora ? requestAnimationFrame(vai) : 0
    }
    const avvia = () => { if (!giroA) giroA = requestAnimationFrame(vai) }
    // il punto (coordinate dello schermo) cade sullo scrigno?
    const sopra = (e: MouseEvent) => {
      if (!righe || (e.target as Element).closest('a, button')) return false
      const R = sc.getBoundingClientRect(), x = e.clientX - R.left - ox0, y = e.clientY - R.top - oy0
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      for (let i = 0; i < 32; i++) { const k = i < 16 ? IB + i : IL + i - 16; x0 = Math.min(x0, X[k]); x1 = Math.max(x1, X[k]); y0 = Math.min(y0, Y[k]); y1 = Math.max(y1, Y[k]) }
      return x >= x0 - 16 && x <= x1 + 16 && y >= y0 - 16 && y <= y1 + 16
    }
    // con il mouse: la manina sopra lo scrigno dice che si può aprire
    let manina = false
    const passa = (e: MouseEvent) => { const m = sopra(e); if (m !== manina) { manina = m; sc.style.cursor = m ? 'pointer' : '' } }
    const tocca = (e: MouseEvent) => {
      if (!sopra(e)) return
      const R = sc.getBoundingClientRect()
      ref.current!.classList.add('s-uno--toccato')
      const ora = S[ANG]
      // già aperto a mano (anche poco, se le scritte sopra lo limitano): si chiude; altrimenti conta l'angolo dato dallo scorrimento
      aA = (peso > 0 && !rilascio ? aA > 0 : ora > 0.6) ? 0 : AMAX
      if (aA && S[ZOOM] < 0.001) {
        // aperto a mano, il coperchio non sale sulle scritte visibili sopra (la riga, o la frase finale e il tasto)
        let tetto = -1e9
        if (cache[10] > 0.001) tetto = zonaTesto + 8
        if (cache[11] > 0.001) {
          // il tasto sta sotto la frase: si tiene conto del suo posto anche prima che compaia (può comparire scorrendo)
          tetto = Math.max(tetto, invito.current!.getBoundingClientRect().bottom - R.top + 10)
        }
        let giu = 0, k = 1, fondoY = 0
        if (Ws >= 820 && !(peso > 0 && (manoGiu || manoK < 1))) {
          // computer: prima scende (fin dove c'è posto sotto), poi si stringe tenendo fermo il fondo; solo alla fine si apre meno
          for (let i = 0; i < 16; i++) fondoY = Math.max(fondoY, Y[IB + i])
          fondoY += oy0
          const cima = altoCoperchio(AMAX), manca = tetto + 14 - cima
          if (manca > 0) {
            giu = Math.min(manca, Math.max(0, Hs - 24 - fondoY))
            const resto = manca - giu
            if (resto > 0) k = Math.max(0.72, 1 - resto / (fondoY - cima))
          }
          manoGiu = giu; manoK = k; manoFondo = fondoY - oy0 - camY
        } else if (Ws >= 820) { giu = manoGiu; k = manoK; fondoY = camY + manoFondo + oy0 }
        const cimaA = (a: number) => { const c = altoCoperchio(a); return giu || k < 1 ? fondoY + giu - k * (fondoY - c) : c }
        while (aA > 0.4 && cimaA(aA) < tetto) aA -= 0.04
        manoApre = aA
      }
      aDa = ora; aT = performance.now(); manoAng = ora; peso = 1; rilascio = false; lT = 0; lampoMano = 0; tTap = tt
      avvia()
    }
    sc.addEventListener('click', tocca)
    if (!tocco) sc.addEventListener('mousemove', passa, { passive: true })

    passo.current = (t: number) => {
      tt = t
      if (peso > 0 && !rilascio && Math.abs(t - tTap) > 0.03) { rilascio = true; rT = performance.now(); avvia() }   // si scorre via: torna lo scorrimento
      const u = fermo ? 0 : posizione(t)
      muovi(t, u)
      // la tela si ridisegna solo se la scena è cambiata in modo visibile
      if (Math.abs(t - ultimo) < 0.0015 && t > 0 && t < 1) return
      ultimo = t
      disegna(t)
    }
    const ro = new ResizeObserver(misura); ro.observe(sc)
    document.fonts?.ready.then(misura)
    misura()
    return () => { ro.disconnect(); sc.removeEventListener('click', tocca); sc.removeEventListener('mousemove', passa); cancelAnimationFrame(giroA); passo.current = () => {} }
  }, [])

  return (
    <section ref={ref} className={`s-uno${fermo ? ' s-uno--fermo' : ''}${tocco ? ' s-uno--tocco' : ''}`} id="uno" aria-labelledby="uno-titolo">
      <div ref={scenaRef} className="s-uno__scena">
        <canvas ref={fondoRef} className="s-uno__fondo" aria-hidden="true" />
        <canvas ref={tela} className="s-uno__tela" aria-hidden="true" />
        <p ref={invitoTocca} className="s-uno__tocca" aria-hidden="true">Tocca</p>

        <div ref={testa} className="s-uno__testa">
          <p className="eyebrow">Su richiesta</p>
          <p className="s-uno__conta" aria-hidden="true"><span ref={conta}>01</span><i /> 04</p>
        </div>

        <p ref={intro} className="s-uno__intro">Il King non fa serie. <span>Fa un pezzo, per una persona.</span></p>

        <div ref={riga} className="s-uno__riga" role="list" aria-label="Come nasce un pezzo">
          {PASSI.map((s, i) => (
            <div key={s.p} role="listitem" className={`s-uno__passo s-uno__passo--${i}`}>
              <span className="s-uno__parola" aria-hidden="true">{s.p}</span>
              <span className="s-uno__piena" style={{ opacity: i ? 0 : 1 }}>{s.p}</span>
              <span className="s-uno__frase" style={{ opacity: i ? 0 : 1 }}><span>{s.f}</span></span>
            </div>
          ))}
        </div>

        <div ref={fine} className="s-uno__fine">
          <h2 id="uno-titolo" className="s-uno__titolo">
            {FINALE.map((r, ri) => (
              <span key={ri} className="s-uno__rigo">
                {r.map(wd => <span key={wd} className="s-uno__w"><span>{wd}</span></span>)}
              </span>
            ))}
          </h2>
          <div ref={invito} className="s-uno__invito">
            {vivo ? (
              <StarBorder as="a" href={IG} target="_blank" rel="noopener noreferrer" className="s-uno__tasto"
                color="#FFD23F" trailColor="#CFA61F" backgroundColor="#0B0905" textColor="#F5F1EC" borderColor="rgba(255,210,63,.28)"
                radius={999} thickness={1.2} stars={2} glow={0.85} sparkle hover="lap" duration={5}>
                Chiedi il tuo
              </StarBorder>
            ) : (
              <a href={IG} target="_blank" rel="noopener noreferrer" className="star-border s-uno__tasto s-uno__tasto--fermo">Chiedi il tuo</a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
