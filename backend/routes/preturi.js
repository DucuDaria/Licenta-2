const express = require('express');
const router = express.Router();
const { getGraficPentruProdus } = require('../services/oracleService');

router.get('/:id', async (req, res) => {
  try {
    const data = await getGraficPentruProdus(req.params.id);
    res.json(data);
  } catch (err) {
    console.error("Eroare grafic:", err);
    res.status(500).json({ error: 'Eroare server grafic' });
  }
});

module.exports = router;
