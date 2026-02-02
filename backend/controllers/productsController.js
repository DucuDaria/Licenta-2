const {
  getAllProductsFromDB,
  getProductsBySearchFromDB,
  getSubtipuriByTermen,
  getProductsByTipNormalizat,
  getBranduriByTermen,
  getConnection
} = require('../services/oracleService');
const oracledb = require('oracledb');

const { normalizeText, extractInfo } = require('../normalize');
const canonical = str =>
  str.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();


const getAllProducts = async (req, res) => {
  try {
    const termen = req.query.termen || null;
    const produse = await getAllProductsFromDB(termen);
    res.json(produse);
  } catch (err) {
    console.error('Eroare la getAllProducts:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getProductsBySearch = async (req, res) => {
  try {
    const termen = req.query.termen;
    if (!termen || termen.trim() === '') {
      return res.status(400).json({ error: 'Termen de căutare este necesar.' });
    }

    const produse = await getProductsBySearchFromDB(termen);
    res.json(produse);
  } catch (err) {
    console.error('Eroare la getProductsBySearch:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getProductsBySearchWithBrand = async (req, res) => {
  try {
    const { denumire } = req.params;
    const { brand } = req.query;

    if (!denumire || !brand) {
      return res.status(400).json({ error: 'Parametri lipsă' });
    }

    const produse = await getProductsBySearchFromDB(denumire);
    const filtrate = produse.filter(p =>
      canonical(p.brand || '') === canonical(brand)
    );

    res.json(filtrate);
  } catch (err) {
    console.error('Eroare la getProductsBySearchWithBrand:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getMediaPreturi = async (req, res) => {
  try {
    const { termen } = req.query;

    if (!termen?.trim()) {
      return res.status(400).json({ error: 'Parametrul "termen" este necesar' });
    }

    const produse = await getAllProductsFromDB(termen);
    const preturiValide = produse
      .map(p => parseFloat(p.pret))
      .filter(p => !isNaN(p) && p > 0);

    if (preturiValide.length === 0) {
      return res.status(404).json({ error: 'Nu există prețuri valide pentru acest termen' });
    }

    const suma = preturiValide.reduce((acc, val) => acc + val, 0);
    const media = parseFloat((suma / preturiValide.length).toFixed(2));

    return res.json({ media });
  } catch (err) {
    console.error('❌ Eroare în getMediaPreturi:', err.message || err);
    res.status(500).json({ error: 'Eroare la calculul mediei' });
  }
};


const getDenumiriByTermen = async (termen) => {
  if (typeof termen !== 'string') {
    console.error('Termen invalid:', termen);
    return [];
  }

  const conn = await getConnection();

  const normTermen = termen.toLowerCase();

  const sql = `
    SELECT DISTINCT denumire 
    FROM produse
    WHERE REGEXP_LIKE(LOWER(denumire), '(^|[^a-z0-9])' || :termen || '([^a-z0-9]|$)')
    FETCH FIRST 50 ROWS ONLY
  `;

  try {
    const result = await conn.execute(sql, { termen: normTermen }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    await conn.close();

    return result.rows.map(row => row.DENUMIRE);
  } catch (err) {
    await conn.close();
    console.error('Eroare SQL getDenumiriByTermen:', err);
    return [];
  }
};


const getDenumiriHandler = async (req, res) => {
  try {
    const { termen } = req.params;
    if (!termen || typeof termen !== 'string') {
      return res.status(400).json({ error: 'Termen invalid sau lipsă' });
    }
    const denumiri = await getDenumiriByTermen(termen);
    res.json(denumiri);
  } catch (err) {
    console.error('Eroare la getDenumiriByTermen handler:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const handleGetBranduriByTermen = async (req, res) => {
  try {
    const { termen } = req.params;
    if (!termen) return res.status(400).json({ error: 'Termen lipsă' });

    const branduri = await getBranduriByTermen(termen);
    res.json(branduri);
  } catch (err) {
    console.error('Eroare la handleGetBranduriByTermen:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getSubtipuri = async (req, res) => {
  try {
    const { termen } = req.params;
    if (!termen) return res.status(400).json({ error: 'Termen lipsă' });

    const subtipuri = await getSubtipuriByTermen(termen);
    res.json(subtipuri);
  } catch (err) {
    console.error('Eroare la getSubtipuri:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getGraficByProductName = async (req, res) => {
  try {
    const { termen } = req.params;
    if (!termen) return res.status(400).json({ error: 'Termen lipsă' });

    const istoric = await getIstoricMediePeTermen(termen);

    if (!istoric.length) {
      return res.status(404).json({ error: 'Fără istoric disponibil' });
    }

    res.json(istoric);
  } catch (err) {
    console.error('❌ Eroare la getGraficByProductName:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getProduseByTipNormalizat = async (req, res) => {
  try {
    const { tip, brand } = req.query;
    if (!tip || !brand) return res.status(400).json({ error: 'Parametri lipsă' });

    const tipNormalizat = normalizeText(tip);
    const brandNormalizat = normalizeText(brand);

    const produse = await getProductsByTipNormalizat(tipNormalizat, brandNormalizat);
    res.json(produse);
  } catch (err) {
    console.error('Eroare la getProduseByTipNormalizat:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};

const getProductsByDenumireAndBrand = async (req, res) => {
  try {
    const denumire = req.params.denumire;
    const brand = req.query.brand;

    if (!denumire || !brand) {
      return res.status(400).json({ error: 'Lipsă denumire sau brand' });
    }

    const produse = await getProductsBySearchFromDB(denumire);
    const filtrate = produse.filter(p =>
      p.denumire && p.brand &&
      normalizeText(p.denumire) === normalizeText(denumire) &&
      normalizeText(p.brand) === normalizeText(brand)
    );

    res.json(filtrate);
  } catch (err) {
    console.error('Eroare la getProductsByDenumireAndBrand:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


const getProduseByBrandAndGroup = async (req, res) => {
  try {
    const brand = req.params.brand;
    const { grup = '', variante = '' } = req.query;

    const grupNormalizat = normalizeText(grup);
    const varianteList = variante
      .split(',')
      .map(v => normalizeText(v.trim()))
      .filter(Boolean);

    const toateProdusele = await getAllProductsFromDB();

    const rezultate = toateProdusele.filter(p => {
      const info = extractInfo(p.denumire, p.brand, p.descriere);
      return (
        normalizeText(info.brand) === normalizeText(brand) &&
        normalizeText(info.tip) === grupNormalizat
      );
    });

    if (rezultate.length === 0 && varianteList.length > 0) {
      console.warn(`⚠️ Grupul "${grup}" nu a fost găsit, fallback pe variante...`);
      const fallback = toateProdusele.filter(p => {
        const info = extractInfo(p.denumire, p.brand, p.descriere);
        return (
          normalizeText(info.brand) === normalizeText(brand) &&
          varianteList.some(v => normalizeText(info.tip).includes(v))
        );
      });
      return res.json(fallback);
    }

    res.json(rezultate);
  } catch (err) {
    console.error('❌ Eroare la filtrarea produselor:', err);
    res.status(500).json({ error: 'Eroare la filtrarea produselor' });
  }
};

const getGrupuriDenumiri = async (req, res) => {
  try {
    const { termen } = req.params;
    if (!termen) return res.status(400).json({ error: 'Termen lipsă' });

    const produse = await getProductsBySearchFromDB(termen);
    const grupuri = groupProductsByTip(produse, 10);
    const labels = grupuri.map(g => g.label);

    res.json(labels);
  } catch (err) {
    console.error('Eroare la getGrupuriDenumiri:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};

module.exports = {
  getAllProducts,
  getProductsBySearch,
  getMediaPreturi,
  getDenumiriByTermen: getDenumiriHandler,
  getBranduriByTermen: handleGetBranduriByTermen,
  getSubtipuri,
  getGraficByProductName,
  getProduseByTipNormalizat,
  getProductsBySearchWithBrand,
  getProductsByDenumireAndBrand,
  getProduseByBrandAndGroup,
  getGrupuriDenumiri,
};
