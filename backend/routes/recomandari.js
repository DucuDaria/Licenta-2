const express = require('express');
const router = express.Router();
const recomandariController = require('../controllers/recomandariController');

router.get('/recomandari', recomandariController.getRecomandari);

module.exports = router;
