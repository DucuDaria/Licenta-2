
import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { auth, db } from '../services/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { FaStar } from 'react-icons/fa';
import PriceChart from './priceChart';
import '../styles/ResultsPage.css';

const capitalize = s =>
  s?.replace(/\b\w/g, ch => ch.toUpperCase()) || '';

const normalizeGramaj = g =>
  g?.toLowerCase().replace(/\s+/g, '').trim() || '';

const normalizeText = str =>
  str
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\w\s]|_/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

const MAGAZINE = {
  1: 'Lidl',
  2: 'Carrefour',
  3: 'Mega Image',
  4: 'Auchan',
  5: 'Profi',
  6: 'Selgros',
  7: 'Metro'
};

export default function SpecificBrand() {
  const { brand } = useParams();
  const { search } = useLocation();
  const denumire = new URLSearchParams(search).get('denumire') || '';
  const nav = useNavigate();

  const [grupuri, setGrupuri] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState(null);

  useEffect(() => {
    if (!brand || !denumire.trim()) {
      setLoading(false);
      setEroare('❌ Brand sau denumire lipsă.');
      return;
    }

    (async () => {
      try {
        const r = await fetch(
          `/api/compare/grupate/${encodeURIComponent(denumire)}/${encodeURIComponent(brand)}`
        );
        if (!r.ok) throw new Error('Eroare la încărcare produse');
        const data = await r.json();
        setGrupuri(data);
      } catch (err) {
        console.error(err);
        setEroare('❌ Nu s-au putut încărca produsele.');
      } finally {
        setLoading(false);
      }
    })();
  }, [brand, denumire]);

  const toFav = async produs => {
    const user = auth.currentUser;
    if (!user) return alert('Trebuie să fii autentificat!');

    try {
      await setDoc(
        doc(db, 'favorites', user.uid, 'produse', String(produs.id)),
        produs
      );
      alert('Adăugat la favorite!');
      window.open(
        `/mapa?id=${produs.id_magazin}&denumire=${encodeURIComponent(produs.denumire)}`,
        '_blank'
      );
    } catch (e) {
      console.error('Eroare favorite:', e);
    }
  };

  return (
    <div className="rezultate-container">
      <h2>
        Produse „{denumire || '—'}” de la brandul: <em>{brand || '—'}</em>
      </h2>
      {grupuri.flatMap(g => g.produse).length > 1 && (
  <div className="global-warning">
    ⚠️ Atenție! Produsele afișate pot avea gramaje sau caracteristici diferite! Compararea nu este exactă!
  </div>
)}


      {loading && <p>🔄 Se încarcă...</p>}
      {eroare && <p className="eroare">{eroare}</p>}

      {!loading && !eroare && grupuri.length === 0 && (
        <p>⚠️ Nu s-au găsit produse pentru acest brand.</p>
      )}

      {!loading &&
        grupuri.map((grup, idx) => {
          const gramajeSet = new Set(
            grup.produse.map(p => normalizeGramaj(p.gramaj))
          );

          const denumiriSet = new Set(
            grup.produse
              .map(p => normalizeText(p.denumire || ''))
              .filter(Boolean)
          );

          const descrieriDiferite = denumiriSet.size > 1;
          const areMaiMultDeDouaProduse = grup.produse.length > 2;

          let status = '✅ Comparabile direct';
          if (
            areMaiMultDeDouaProduse &&
            (gramajeSet.size > 1 || gramajeSet.has(''))
          ) {
            status = '⚠️ Gramaj diferit – nu comparabile direct';
          }

          const ref = grup.produse[0];
          const titluFrumos = `${capitalize(ref.tip || denumire)} (${capitalize(
            ref.brand || brand
          )})`;

          return (
            <div key={idx} className="grup-box">
              <h3>{titluFrumos}</h3>

              <ul className="produse-lista">
                {grup.produse.map((p, i) => (
                  <li key={i} className="produs-card">
                    <strong>{p.denumire}</strong>{' '}
                    —{' '}
                    {typeof p.pret === 'number'
                      ? `${p.pret.toFixed(2)} lei`
                      : 'Preț indisponibil'}

                    <img
                      src={
                        p.poza_url?.startsWith('http')
                          ? p.poza_url
                          : 'https://cdn3.iconfinder.com/data/icons/file-and-folder-outline-icons-set/144/Image_Error-512.png'
                      }
                      alt={p.denumire || 'Imagine indisponibilă'}
                      className="produs-img"
                    />

                    <button
                      className="fav-btn"
                      title="Favorite"
                      onClick={() => toFav(p)}
                    >
                      <FaStar color="gold" />
                    </button>

                    {p.link_cumparare && (
                      <>
                        <br />
                        <a
                          href={p.link_cumparare}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Cumpără
                        </a>
                      </>
                    )}

                    <br />
                    <small>
                      Magazin:{' '}
                      {p.nume_magazin ?? MAGAZINE[p.id_magazin] ?? 'necunoscut'}
                      {p.gramaj && ` (${p.gramaj})`}
                    </small>
                  </li>
                ))}
              </ul>

              {descrieriDiferite && (
                <div className="warning-box">
                  ⚠️ Produsele din acest grup au denumiri diferite. Verifică atent detaliile.
                </div>
              )}

              {areMaiMultDeDouaProduse && <strong>{status}</strong>}

              {grup.produse.length > 0 && (
                <div className="grafic-container">
                  <PriceChart termen={denumire} />
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}
