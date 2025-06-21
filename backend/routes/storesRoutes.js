const express = require('express');
const router = express.Router();
const { getMagazine } = require('../controllers/storesController');

router.get('/magazine', getMagazine);

module.exports = router;
