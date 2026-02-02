
const express = require('express');
const router = express.Router();

const {
  getIstoricPreturi,
  genereazaIstoric,
  postGenereazaIstoricPeCategorie,
  getIstoricMedieGenerica ,
  postGenereazaIstoric
} = require('../controllers/istoricController');

router.get('/medie/:termen', getIstoricMedieGenerica); 
router.get('/:termen', getIstoricPreturi);
router.post('/genereaza/:termen', postGenereazaIstoric);
router.post('/genereaza-categorie/:termen', postGenereazaIstoricPeCategorie);

module.exports = router;
