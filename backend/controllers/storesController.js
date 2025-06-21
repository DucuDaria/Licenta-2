const { getAllMagazine } = require('../services/oracleService');

exports.getMagazine = async (req, res) => {
  try {
    const results = await getAllMagazine();
    res.json(results);
  } catch (err) {
    console.error("Eroare Oracle:", err);
    res.status(500).json({ error: "Eroare server Oracle" });
  }
};
