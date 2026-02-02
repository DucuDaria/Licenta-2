const { getAllProductsFromDB } = require('../services/oracleService');
const { normalizeText, extractInfo } = require('../normalize');

const groupDenumiri = async (req, res) => {
  try {
    const { denumiri = [], termen = '' } = req.body;
    if (!denumiri.length && !termen) {
      return res.status(400).json({ error: 'Furnizează denumiri sau termen' });
    }

    const produse = await getAllProductsFromDB(termen);
    const grupuri = {};

    for (const p of produse) {
      const info = extractInfo(p.denumire, p.brand || '', p.descriere || '');
      const cheie = normalizeText(info.tip || p.denumire);
      if (!grupuri[cheie]) grupuri[cheie] = new Set();
      if (info.brand) grupuri[cheie].add(info.brand);
    }

    const rezultat = Object.entries(grupuri).map(([denumire, branduriSet]) => ({
      denumire,
      branduri: Array.from(branduriSet)
    }));

    res.json({ grupuri: rezultat });
  } catch (err) {
    console.error('Eroare în groupDenumiri:', err.message);
    res.status(500).json({ error: 'Eroare server' });
  }
};

module.exports = {
  groupDenumiri
};
