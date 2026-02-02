const express = require('express');
const router = express.Router();
const { registerUser, loginUser } = require('../controllers/authController');
const productsController = require('../controllers/productsController');
const verifyToken = require('../verifyToken');


router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/search/:termen', verifyToken, productsController.getProductsBySearch);
router.get('/secure-info', verifyToken, (req, res) => {
  res.json({ message: `Salut, ${req.user.email}. Ai acces la zona securizată.` });
});

module.exports = router;
