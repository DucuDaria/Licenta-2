const { getProductsByBrandAndTermenFromDB } = require('../services/oracleService');
const { groupProducts } = require('../normalize');

exports.getGroupedComparison = async (req, res) => {
  try {
    const { termen, brand } = req.params;
    if (!termen || !brand) return res.status(400).json({ error: 'Lipsesc parametrii' });

    const produse = await getProductsByBrandAndTermenFromDB(brand, termen);
    const grupuri = groupProducts(produse);

    res.json(Object.entries(grupuri).map(([cheie, produse]) => ({ cheie, produse })));
  } catch (err) {
    console.error('❌ Eroare în getGroupedComparison:', err);
    res.status(500).json({ error: 'Eroare internă server' });
  }
};
