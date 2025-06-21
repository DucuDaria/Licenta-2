const express = require('express');
const router = express.Router();
const favoritesController = require('../controllers/favoritesController');

router.get('/complementare/:uid', favoritesController.getComplementare);

module.exports = router;
