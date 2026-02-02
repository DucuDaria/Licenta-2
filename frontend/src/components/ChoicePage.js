import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useGrouped } from '../useGrouped';
import { normalizeText } from '../normalize';
import '../styles/ChoicePage.css';

const termeniGenerici = [
  'banane', 'cartofi', 'ceapa', 'ceapă', 'rosii', 'roșii', 'morcovi', 'usturoi',
  'salata', 'ardei', 'castraveti', 'mere', 'afine', 'piersici', 'pere', 'dovlecei', 'caise', 'lapte'
];

export default function ChoicePage() {
  const nav = useNavigate();
  const { search } = useLocation();
  const termen = new URLSearchParams(search).get('termen') || '';

  const [isGeneric, setIsGeneric] = useState(false);
  const [subtipuriBrute, setSubtipuriBrute] = useState([]);
  const [denumiriBrute, setDenumiriBrute] = useState([]);

  const [tipSelectat, setTipSelectat] = useState('');
  const [denumireSelectata, setDenumireSelectata] = useState('');
  const [brandSelectat, setBrandSelectat] = useState('');
  const [vreaBrandAnume, setVreaBrandAnume] = useState(false);

  const [grupuri, setGrupuri] = useState([]);
  const [brands, setBrands] = useState([]);

  const [loadingDenumiri, setLoadingDenumiri] = useState(true);
  const [loadingBrands, setLoadingBrands] = useState(false);
  const filterByWholeWord = (denumiri, cuvant) => {
    if (!cuvant) return denumiri;
    const pattern = new RegExp(`\\b${cuvant}\\b`, 'i');
    return denumiri.filter(d => pattern.test(normalizeText(d)));
  };

  useEffect(() => {
    const norm = normalizeText(termen);
    const esteGeneric = termeniGenerici.includes(norm);
    setIsGeneric(esteGeneric);
    setLoadingDenumiri(true);

    const fetchDenumiri = async () => {
      try {
        if (esteGeneric) {
          const res = await fetch(`/api/products/subtipuri/${encodeURIComponent(termen)}`);
          const data = await res.json();
          const filtrate = filterByWholeWord(data.filter(Boolean), norm);
          setSubtipuriBrute(filtrate);
        } else {
          const res = await fetch(`/api/products/denumiri/${encodeURIComponent(termen)}`);
          const data = await res.json();
          const filtrate = filterByWholeWord(data.filter(Boolean), norm);
          setDenumiriBrute([...new Set(filtrate)]);
        }
      } catch (err) {
        esteGeneric ? setSubtipuriBrute([]) : setDenumiriBrute([]);
      } finally {
        setLoadingDenumiri(false);
      }
    };

    fetchDenumiri();

    setTipSelectat('');
    setDenumireSelectata('');
    setBrandSelectat('');
    setVreaBrandAnume(false);
    setGrupuri([]);
  }, [termen]);


  const grupuriGenerice = useGrouped(useMemo(
    () => subtipuriBrute.map(n => ({ name: n })),
    [subtipuriBrute]
  ));

  const grupuriSpecifice = useGrouped(useMemo(
    () => denumiriBrute.map(n => ({ name: n })),
    [denumiriBrute]
  ));

  useEffect(() => {
    if (isGeneric) {
      setGrupuri(grupuriGenerice);
    } else {
      (async () => {
        setLoadingBrands(true);
        const enriched = await Promise.all(
          grupuriSpecifice.map(async g => {
            const allBrands = [];
            for (const v of g.variants) {
              try {
                const res = await fetch(`/api/products/brands/${encodeURIComponent(v)}`);
                const br = await res.json();
                allBrands.push(...(br || []));
              } catch {}
            }
            return { ...g, brands: [...new Set(allBrands)] };
          })
        );

        const filtrate = enriched.filter(g => (g.brands || []).length > 0);
        setGrupuri(filtrate);
        setLoadingBrands(false);
      })();
    }
  }, [isGeneric, grupuriGenerice, grupuriSpecifice]);

  useEffect(() => {
    const grup = grupuri.find(g => g.label === denumireSelectata);
    setBrands(grup?.brands || []);
  }, [denumireSelectata, grupuri]);

  const submit = e => {
    e.preventDefault();
    if (isGeneric && tipSelectat) {
      nav(`/rezultate?termen=${encodeURIComponent(tipSelectat)}`);
    } else if (!isGeneric && denumireSelectata) {
      if (vreaBrandAnume && brandSelectat) {
        nav(`/brand/${encodeURIComponent(brandSelectat)}?denumire=${encodeURIComponent(denumireSelectata)}`);
      } else {
        nav(`/rezultate?termen=${encodeURIComponent(denumireSelectata)}`);
      }
    }
  };

  const viewAll = () => {
    nav(`/rezultate?termen=${encodeURIComponent(termen)}`);
  };

  return (
    <div className="choice-container">
      <h2>Comparație pentru: <em>{termen}</em></h2>

      <div className="button-group">
        <button onClick={viewAll}>🔎 Vizualizează toate produsele</button>
      </div>

      <form onSubmit={submit} className="brand-form">
        {loadingDenumiri ? (
          <p>🔄 Se încarcă denumirile disponibile...</p>
        ) : isGeneric ? (
          <label>
            Denumire specifică:
            <select
              value={tipSelectat}
              onChange={e => setTipSelectat(e.target.value)}
              required
            >
              <option value="">— Selectează tip —</option>
              {grupuri.map(t => (
                <option key={t.label}>{t.label}</option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label>
              Denumire produs:
              <select
                value={denumireSelectata}
                onChange={e => {
                  setDenumireSelectata(e.target.value);
                  setBrandSelectat('');
                }}
                required
              >
                <option value="">— Selectează denumire —</option>
                {grupuri.map(g => (
                  <option key={g.label}>{g.label}</option>
                ))}
              </select>
            </label>

            <label>
              <div className="checkbox-wrapper">
              <input
                type="checkbox"
                checked={vreaBrandAnume}
                onChange={e => setVreaBrandAnume(e.target.checked)}
                 id="brandCheckbox"
              />
               <label htmlFor="brandCheckbox">Selectează un brand</label>
               </div>
            </label>

            {vreaBrandAnume && (
              <>
                {loadingBrands ? (
                  <p>🔄 Se încarcă brandurile...</p>
                ) : brands.length > 0 ? (
                  <label>
                    Brand:
                    <select
                      value={brandSelectat}
                      onChange={e => setBrandSelectat(e.target.value)}
                      required
                    >
                      <option value="">— Selectează brand —</option>
                      {brands.map(b => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p>⚠️ Nu există branduri disponibile.</p>
                )}
              </>
            )}
          </>
        )}

        <button
          type="submit"
          disabled={
            (isGeneric && !tipSelectat) ||
            (!isGeneric && (!denumireSelectata || (vreaBrandAnume && !brandSelectat)))
          }
        >
          🔍 Vezi produse
        </button>
      </form>
    </div>
  );
}
