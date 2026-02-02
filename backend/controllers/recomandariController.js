const { getRecomandariPeBazaCautarii } = require('../services/oracleService');

exports.getRecomandari = async (req, res) => {
  const { id, termen } = req.query;
  if (!id || !termen) {
    return res.status(400).json({ error: "Lipsesc parametrii id sau termen" });
  }

  try {
    const recomandari = await getRecomandariPeBazaCautarii(id, termen);
    res.json(recomandari);
  } catch (err) {
    console.error("❌ Eroare recomandări:", err);
    res.status(500).json({ error: "Eroare internă server" });
  }
};
