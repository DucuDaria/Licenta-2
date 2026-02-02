const express = require('express');
const router = express.Router();
const { groupDenumiri } = require('../controllers/groupingController');

router.post('/group-denumiri', groupDenumiri);

module.exports = router;
