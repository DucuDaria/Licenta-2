
const express = require('express');
const router = express.Router();
const { getMediaPreturi } = require('../controllers/mediaController');

router.get('/', getMediaPreturi);

module.exports = router;
