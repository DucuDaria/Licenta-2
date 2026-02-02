const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Acces interzis. Token lipsă.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secrettoken');
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Token error:', err);
    return res.status(401).json({ error: 'Token invalid sau expirat.' });
  }
};
