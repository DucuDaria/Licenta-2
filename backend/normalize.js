
function normalizeText(str) {
  return str
    ?.normalize("NFD")
    .replace(/\p{Diacritic}/gu, '')        // elimină diacritice
    .replace(/[^\w\s]/g, '')               // elimină orice simboluri/punctuație
    .replace(/\s+/g, ' ')                  // spații multiple → unul singur
    .toLowerCase()
    .trim() || '';
}

const tipuriGenerice = new Set([
  'banane', 'banana', 'ceapa', 'ceapă',
  'rosii', 'roșii', 'rosie', 'roșie',
  'cartofi', 'cartof', 'morcovi', 'morcov',
  'usturoi', 'ardei', 'salata', 'salată',
  'castraveti', 'castravete', 'mere', 'mar', 'afine'
]);


function extractInfo(denumire, brand, descriere = '') {
  const norm = normalizeText(denumire);
  const descriereNorm = normalizeText(descriere);
  const brandNorm = normalizeText(brand);

  const qtyMatch =
    norm.match(/\b(\d+(?:[.,]\d+)?\s?(g|kg|ml|l|buc))\b/i) ||
    descriereNorm.match(/\b(\d+(?:[.,]\d+)?\s?(g|kg|ml|l|buc))\b/i);
  const qty = qtyMatch ? qtyMatch[1].replace(',', '.') : '';

  let tip = norm;
  if (brandNorm) tip = tip.replace(new RegExp(`\\b${brandNorm}\\b`, 'gi'), '');
  if (qty) tip = tip.replace(new RegExp(`\\b${qty}\\b`, 'gi'), '');


  let cuvinte = tip.split(/\s+/).filter(w => w.length > 1);
  tip = cuvinte.slice(0, 4).join(' '); 
  return {
    tip: tip || 'necunoscut',
    brand: brandNorm || 'generic',
    gramaj: qty,
    esteGeneric: tipuriGenerice.has(tip),
    descriereNormalizata: descriereNorm
  };
}

function groupProducts(produse) {
  const grupuri = {};

  for (const p of produse) {
    const brand = (p.brand || 'generic').toLowerCase();
    const info = extractInfo(p.denumire, brand, p.descriere);
    const cheie = `${info.tip}|${info.brand}`;

    if (!grupuri[cheie]) grupuri[cheie] = [];

    grupuri[cheie].push({
      ...p,
      gramaj: info.gramaj,
      tip: info.tip,
      brand: info.brand,
      esteGeneric: info.esteGeneric,
      descriereNormalizata: info.descriereNormalizata
    });
  }

  return grupuri;
}

function afisareGrupuri(grupuri, idMagazinMap = {}) {
  const output = [];

  for (const cheie in grupuri) {
    const produse = grupuri[cheie];
    const referinta = produse[0];

    const descrieri = new Set(produse.map(p => p.descriereNormalizata).filter(Boolean));
    const gramaje = new Set(produse.map(p => (p.gramaj || '').toLowerCase().trim()).filter(Boolean));
    const toateGenerice = produse.every(p => p.esteGeneric);

    let simbol = '🛒';
    let status = '✅ Comparabil (identic)';

    if (descrieri.size > 1) {
      simbol = '🥫';
      status = '⚠️ Nu comparabil direct (descriere diferită)';
    } else if (toateGenerice && gramaje.size > 1) {
      simbol = '🥫';
      status = '⚠️ Produse generice, dar cu gramaje diferite';
    } else if (descrieri.size === 0) {
      simbol = '❓';
      status = '⚠️ Lipsă descriere pentru comparare';
    }

    const titlu = `${simbol} ${capitalize(`${referinta.tip} ${referinta.gramaj}`)} (${capitalize(referinta.brand)})`;
    output.push('\n' + titlu);

    for (const p of produse) {
      const magazin = idMagazinMap[p.id_magazin] || 'Magazin';
      output.push(`- ${magazin}: ${p.pret.toFixed(2)} lei${p.gramaj ? ` (${p.gramaj})` : ''}`);
    }

    output.push(status);
  }

  return output.join('\n');
}

function capitalize(str) {
  return str.replace(/\b\w/g, l => l.toUpperCase());
}

module.exports = {
  normalizeText,
  extractInfo,
  groupProducts,
  afisareGrupuri
};
