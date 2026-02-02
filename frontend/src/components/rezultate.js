import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  cautaProduse,
  cautaProduseDupaTip,
  getAllProduse,
  getIstoricPreturi
} from '../services/api';
import { auth, db } from '../services/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { FaStar } from 'react-icons/fa';
import '../styles/ResultsPage.css';
import PriceChart from './priceChart';

function Rezultate() {
  const [produse, setProduse] = useState([]);
  const [filtru, setFiltru] = useState('toate');
  const [mediaPret, setMediaPret] = useState(null);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState(null);
  const [istoricMedie, setIstoricMedie] = useState(null);

  const [paginaCurenta, setPaginaCurenta] = useState(1);
  const produsePerPagina = 10;

  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const termenBrut = params.get('termen') || '';
  const tip = params.get('tip');
  const brand = params.get('brand');

  const fallbackImg = 'https://cdn3.iconfinder.com/data/icons/file-and-folder-outline-icons-set/144/Image_Error-512.png';

  const magazineMap = {
    1: "Lidl", 2: "Carrefour", 3: "Mega Image", 4: "Auchan",
    5: "Profi", 6: "Selgros", 7: "Metro"
  };

  const normalizeText = (str) =>
    str
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w\s]|_/g, "")
      .replace(/\s+/g, " ")
      .toLowerCase()
      .trim();

  const extrageGramaj = (descriere) => {
    if (!descriere || typeof descriere !== 'string') return null;
    const text = descriere.toLowerCase();
    const match = text.match(/(\d+(?:[.,]\d+)?)(\s?)(kg|g)/);
    if (match) {
      const valoare = parseFloat(match[1].replace(',', '.'));
      const unitate = match[3];
      return unitate === 'kg' ? Math.round(valoare * 1000) : Math.round(valoare);
    }
    return null;
  };

  useEffect(() => {
    const fetchResults = async () => {
      try {
        setLoading(true);
        setEroare(null);
        setIstoricMedie(null);

        let data = [];

        if (tip && brand) {
          const rasp = await cautaProduseDupaTip(tip, brand);
          data = rasp?.produse || [];
        } else if (termenBrut) {
          data = await cautaProduse(termenBrut);

          if (!Array.isArray(data) || data.length === 0) {
            setEroare(`⚠️ Nicio potrivire pentru „${termenBrut}”.`);
          }
        } else {
          data = await getAllProduse();
        }

        if (!Array.isArray(data)) {
          setEroare("⚠️ Răspuns invalid de la server.");
          setProduse([]);
        } else {
          setProduse(data);
        }

        const preturiValide = data
          .map(p => p.pret)
          .filter(p => typeof p === 'number' && p > 0);

        const mediaLocala =
          preturiValide.length > 0
            ? preturiValide.reduce((a, b) => a + b, 0) / preturiValide.length
            : null;

        setMediaPret(mediaLocala);

        const primTermen = tip || termenBrut.split(' ')[0]?.trim();
        if (primTermen) {
          try {
            const istoricRes = await getIstoricPreturi(primTermen);
            if (Array.isArray(istoricRes)) {
              setIstoricMedie(istoricRes);
            } else if (Array.isArray(istoricRes?.istoric)) {
              setIstoricMedie(istoricRes.istoric);
            } else {
              setIstoricMedie([]);
            }
          } catch (e) {
            console.warn("Nu s-a putut încărca istoricul prețurilor:", e);
            setIstoricMedie([]);
          }
        }

      } catch (err) {
        console.error("Eroare la încărcarea rezultatelor:", err);
        setEroare("❌ Nu s-a putut încărca lista de produse.");
        setProduse([]);
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [termenBrut, tip, brand]);

  useEffect(() => {
    setPaginaCurenta(1);
  }, [filtru, produse]);

  const adaugaLaFavorite = async (produs) => {
    const user = auth.currentUser;
    if (!user) return alert("Trebuie să fii autentificat!");

    try {
      const produsRef = doc(db, "favorites", user.uid, "produse", produs.id?.toString() || produs.denumire);
      await setDoc(produsRef, produs);
      window.open(`/mapa?id=${produs.id_magazin}&termen=${encodeURIComponent(tip || termenBrut)}`, '_blank');
    } catch (error) {
      console.error("Eroare la adăugare în favorite:", error);
    }
  };

  const aplicaFiltru = () => {
    const rezultate = [...produse];
    switch (filtru) {
      case 'subMedie': return rezultate.filter(p => p.pret < mediaPret);
      case 'pesteMedie': return rezultate.filter(p => p.pret >= mediaPret);
      case 'pretCresc': return rezultate.sort((a, b) => a.pret - b.pret);
      case 'pretDesc': return rezultate.sort((a, b) => b.pret - a.pret);
      case 'alphaAsc': return rezultate.sort((a, b) => a.denumire.localeCompare(b.denumire));
      case 'alphaDesc': return rezultate.sort((a, b) => b.denumire.localeCompare(a.denumire));
      case 'idMagCresc': return rezultate.sort((a, b) => a.id_magazin - b.id_magazin);
      case 'idMagDesc': return rezultate.sort((a, b) => b.id_magazin - a.id_magazin);
      default: return rezultate;
    }
  };

  const termenAfisat = tip || termenBrut || '—';
  const produseFiltrate = aplicaFiltru();
  const indexStart = (paginaCurenta - 1) * produsePerPagina;
  const indexEnd = indexStart + produsePerPagina;
  const produseAfisate = produseFiltrate.slice(indexStart, indexEnd);

  const pretMinim = Math.min(...produseAfisate.map(p => p.pret ?? Infinity));
  const gramaje = produseAfisate.map(p => extrageGramaj(p.descriere)).filter(g => g !== null);
  const gramajeUnice = Array.from(new Set(gramaje));
  const auGramajeDiferite = gramajeUnice.length > 1;
  const descrieriUnice = Array.from(new Set(produseAfisate.map(p => p.descriere?.trim()).filter(Boolean)));
  const branduriUnice = Array.from(new Set(produseAfisate.map(p => p.brand?.trim()).filter(Boolean)));
  const auDescrieriDiferite = descrieriUnice.length > 1;
  const auBranduriDiferite = branduriUnice.length > 1;

  return (
    <div className="rezultate-container">
      <h2>Rezultate pentru: <em>{termenAfisat}</em></h2>

      {loading && <p>🔄 Se încarcă rezultatele...</p>}
      {eroare && <p style={{ color: 'red', fontWeight: 'bold' }}>{eroare}</p>}

      {!loading && !eroare && auGramajeDiferite && (
        <div className="warning-box" style={{ color: 'red', fontWeight: 'bold' }}>
          ⚠️ ATENȚIE! Produsele afișate au gramaje diferite și s-ar putea să nu fie comparabile direct.
        </div>
      )}

      {!loading && !eroare && (auDescrieriDiferite || auBranduriDiferite) && (
        <div className="warning-box" style={{ color: 'red', fontWeight: 'bold', marginTop: '0.5rem' }}>
          ⚠️ Produsele afișate pot avea <u>branduri</u> sau <u>gramaje</u> diferite. Verificați cu atenție!
        </div>
      )}

      {!loading && !eroare && (
        <>
          <div className="filtre-box">
            {[['toate', 'Toate'],
              ['subMedie', `Sub medie (${mediaPret?.toFixed(2) ?? '?'})`],
              ['pesteMedie', `Peste medie (${mediaPret?.toFixed(2) ?? '?'})`],
              ['pretCresc', 'Preț ↑'],
              ['pretDesc', 'Preț ↓'],
              ['alphaAsc', 'A–Z'],
              ['alphaDesc', 'Z–A'],
              ['idMagCresc', 'ID Magazin ↑'],
              ['idMagDesc', 'ID Magazin ↓']
            ].map(([val, label]) => (
              <button key={val} className="filtru-btn" onClick={() => setFiltru(val)}>
                {label}
              </button>
            ))}
          </div>

          {produseAfisate.length === 0 ? (
            <p>⚠️ Nu s-au găsit produse pentru termenul introdus.</p>
          ) : (
            <>
              <ul className="produse-lista">
                {produseAfisate.map((produs, index) => {
                  const esteMinim = produs.pret === pretMinim;
                  const key = produs.id || `${produs.denumire}-${index}`;
                  return (
                    <li key={key} className={`produs-card ${esteMinim ? 'cel-mai-ieftin' : ''}`} style={{ position: 'relative' }}>
                      {esteMinim && <div className="ribbon">🎯 Cel mai ieftin</div>}
                      <img
                        src={produs.poza_url || fallbackImg}
                        alt={produs.denumire}
                        className="produs-img"
                        onError={(e) => { e.target.onerror = null; e.target.src = fallbackImg; }}
                      />
                      <strong>{produs.denumire}</strong><br />
                      {Number.isFinite(produs.pret)
                        ? `${produs.pret.toFixed(2)} lei`
                        : (<><span>Preț indisponibil</span><br /><span style={{ color: '#dc3545' }}>Produsul nu este în stoc</span></>)}
                      <br />
                      <small>{produs.descriere ? `📦 ${produs.descriere}` : '📦 Fără descriere'}</small>

                      <button onClick={() => adaugaLaFavorite(produs)} className="fav-btn" title="Adaugă la favorite">
                        <FaStar color="gold" />
                      </button>

                      <br />
                      <a href={produs.link_cumparare} target="_blank" rel="noopener noreferrer">Cumpără</a><br />
                      <small>Magazin: {magazineMap[produs.id_magazin] ?? 'necunoscut'}</small>
                    </li>
                  );
                })}
              </ul>

              {produseFiltrate.length > produsePerPagina && (
                <div className="paginare">
                  <button
                    onClick={() => setPaginaCurenta(prev => Math.max(prev - 1, 1))}
                    disabled={paginaCurenta === 1}
                  >
                    ⬅️ Înainte
                  </button>
                  <span style={{ margin: '0 1rem' }}>
                    Pagina {paginaCurenta} din {Math.ceil(produseFiltrate.length / produsePerPagina)}
                  </span>
                  <button
                    onClick={() => setPaginaCurenta(prev => prev + 1)}
                    disabled={paginaCurenta >= Math.ceil(produseFiltrate.length / produsePerPagina)}
                  >
                    Următoarea ➡️
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {!loading && (tip || termenBrut) && (
        <div className="grafic-container">
          <h3 style={{ textAlign: 'center' }}>
            Grafic preț mediu pentru <em>{termenAfisat}</em> (pe 12 luni)
          </h3>
          <PriceChart termen={termenAfisat} aggregatedData={istoricMedie} />
        </div>
      )}
    </div>
  );
}

export default Rezultate;
