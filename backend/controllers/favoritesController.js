const { getComplementareFromDB } = require('../services/oracleService');

exports.getComplementare = async (req, res) => {
  try {
    const { uid } = req.params;

    if (!uid) {
      return res.status(400).json({ error: 'Lipsă UID utilizator' });
    }

    const produse = await getComplementareFromDB(uid);
    res.json(produse);
  } catch (err) {
    console.error("Eroare în controller (complementare):", err);
    res.status(500).json({ error: 'Eroare server' });
  }
};
