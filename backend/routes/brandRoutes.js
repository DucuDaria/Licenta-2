
const express = require('express');
const router = express.Router();
const brandController = require('../controllers/brandController');

router.get('/:termen', brandController.getBranduriByTermen);
router.get('/by-brand', brandController.getProductsByBrandAndTermen);
router.get('/subtipuri/:termen', brandController.getSubtipuriByTermen);

module.exports = router;
