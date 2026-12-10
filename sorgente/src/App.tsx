import { useEffect, useState, type CSSProperties } from 'react'
import ClickSpark from './reactbits/ClickSpark/ClickSpark'
import { B } from './roccia'
import Apertura from './sezioni/Apertura'
import Fonte from './sezioni/Fonte'
import Carta from './sezioni/Carta'
import Tagli from './sezioni/Tagli'
import Forma from './sezioni/Forma'
import Uno from './sezioni/Uno'

// id="top" sta sulla prima sezione (Apertura)
export default function App() {
  const [sceso, setSceso] = useState(false)
  useEffect(() => {
    let ora = false                                    // React si sveglia solo quando la barra cambia davvero
    const leggi = () => { const s = scrollY > 24; if (s !== ora) { ora = s; setSceso(s) } }
    leggi(); addEventListener('scroll', leggi, { passive: true })
    return () => removeEventListener('scroll', leggi)
  }, [])
  return (
    <ClickSpark sparkColor={['#FFD23F', '#ffffff']} sparkCount={10} sparkRadius={26} sparkSize={11} glow={0.6}>
      <header className={`nav${sceso ? ' is-scrolled' : ''}`}>
        <div className="nav-bar">
          <a className="nav-brand" href="#top" aria-label="RocciaKarats, torna all'inizio">
            <img src={`${B}img/logo-roccia-karats.png?v=2`} alt="" width={32} height={32} />
            <span>RocciaKarats.com</span>
          </a>
          <a className="nav-ig" href="https://www.instagram.com/therealgallo.recs/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" /></svg></a>
        </div>
      </header>

      <main>
        <Apertura />
        <Fonte />
        <Carta />
        <Tagli />
        <Forma />
        <Uno />
      </main>

      <footer className="foot">
        <p className="foot-motto">Il nuovo King trasforma la pressione in gioielli.</p>
        <div className="foot-bands"><i /><i /><i /><i /><div className="ri"><div className="ri-riga"><p className="ri-nome"><b>©</b>Roccia Industries<span> · proprietà del nuovo King del Rap</span></p><nav className="ri-legali" aria-label="Note legali"><a href="termini.html">Termini</a><a href="privacy.html">Privacy</a><a href="privacy.html#cookie">Cookie</a></nav></div><ul className="ri-gemme">
          <li><a href="https://www.rocciamusic.com" style={{ '--g': '#28A833' } as CSSProperties} title="RocciaMusic.com · gemma del Tempo"><i />Music</a></li>
          <li><a href="https://rocciagames.com" style={{ '--g': '#E3000F' } as CSSProperties} title="RocciaGames.com · gemma della Realtà"><i />Games</a></li>
          <li><a href="https://rocciacards.com" style={{ '--g': '#47BCF6' } as CSSProperties} title="RocciaCards.com · gemma dello Spazio"><i />Cards</a></li>
          <li><a href="https://rocciaelixir.com" style={{ '--g': '#A06BEB' } as CSSProperties} title="RocciaElixir.com · gemma del Potere"><i />Elixir</a></li>
          <li><a href="./" aria-current="page" style={{ '--g': '#FFD23F' } as CSSProperties} title="RocciaKarats.com · gemma della Mente"><i />Karats</a></li>
          <li><a href="https://rocciatech.com" style={{ '--g': '#F28C28' } as CSSProperties} title="RocciaTech.com · gemma dell'Anima"><i />Tech</a></li>
        </ul></div></div>
      </footer>
    </ClickSpark>
  )
}
