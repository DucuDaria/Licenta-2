const {
  getBranduriByTermen,
  getProductsByBrandAndTermenFromDB,
  getSubtipuriByTermen,
  getProductsByTipNormalizat
} = require('../services/oracleService');

exports.getBranduriByTermen = async (req, res) => {
  try {
    const termen = req.query.termen;
    if (!termen) {
      return res.status(400).json({ error: 'Parametrul "termen" este necesar.' });
    }

    const branduri = await getBranduriByTermen(termen);
    res.json(branduri);
  } catch (err) {
    console.error('Eroare la căutare branduri:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};


exports.getProductsByBrandAndTermen = async (req, res) => {
  try {
    const { brand, termen } = req.query;
    if (!brand || !termen) {
      return res.status(400).json({ error: 'Lipsesc parametrii brand sau termen.' });
    }
    const produse = await getProductsByBrandAndTermenFromDB(brand, termen);
    res.json(produse);
  } catch (error) {
    console.error('Eroare în controllerul de brand:', error);
    res.status(500).json({ error: 'Eroare server' });
  }
};


exports.getSubtipuriByTermen = async (req, res) => {
  try {
    const termen = req.params.termen;
    const subtipuri = await getSubtipuriByTermen(termen);
    res.json(subtipuri);
  } catch (err) {
    console.error('Eroare la subtipuri:', err);
    res.status(500).json({ error: 'Eroare la obținerea subtipurilor' });
  }
};


exports.getProductsByTipNormalizat = async (req, res) => {
  try {
    const { tip } = req.query;
    if (!tip) return res.status(400).json({ error: 'Parametrul "tip" este obligatoriu.' });

    const produse = await getProductsByTipNormalizat(tip);
    res.json(produse);
  } catch (err) {
    console.error('Eroare la căutare după tip normalizat:', err);
    res.status(500).json({ error: 'Eroare server' });
  }
};
