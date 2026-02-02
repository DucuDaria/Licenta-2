const express = require('express');
const router = express.Router();
const { getGroupedComparison } = require('../controllers/compareController');

router.get('/grupate/:termen/:brand', getGroupedComparison);

module.exports = router;
