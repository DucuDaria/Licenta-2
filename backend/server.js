const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// ✅ Importuri corecte pentru rute
const productsRoutes = require('./routes/productsRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const searchRoutes = require('./routes/searchRoutes');
const storesRoutes = require('./routes/storesRoutes');
const favoritesRoutes = require('./routes/favorites');
const preturiRoutes = require('./routes/preturi');
app.use('/api/preturi', preturiRoutes);

// ✅ Rute montate
app.use('/api/products', productsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/cautari', searchRoutes);
app.use('/api/magazine', storesRoutes);
app.use('/api/favorites', favoritesRoutes);

// ✅ Pornire server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
