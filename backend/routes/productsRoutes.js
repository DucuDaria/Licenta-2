const express = require('express');
const router = express.Router();
const controller = require('../controllers/productsController');

router.get('/', controller.getAllProducts);

router.get('/brands/:termen', controller.getBranduriByTermen);
router.get('/search', controller.getProductsBySearch);

router.get('/subtipuri/:termen', controller.getSubtipuri);

router.get('/grafic/:termen', controller.getGraficByProductName);
router.get('/rezultate/tip', controller.getProduseByTipNormalizat);
router.get('/denumiri/:termen', controller.getDenumiriByTermen);
router.get('/rezultate', controller.getProductsBySearch);
router.get('/search/:denumire/brand', controller.getProductsByDenumireAndBrand);
router.get('/media', controller.getMediaPreturi);
router.get('/brand/:brand', controller.getProduseByBrandAndGroup);

module.exports = router;
