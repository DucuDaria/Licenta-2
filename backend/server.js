
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());


const productsRoutes = require('./routes/productsRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const searchRoutes = require('./routes/searchRoutes');
const recomandariRoutes = require('./routes/recomandari');
const preturiRoutes = require('./routes/preturi');
const brandRoutes = require('./routes/brandRoutes');
const istoricRouter = require('./routes/istoric');
const mediaRoutes = require('./routes/mediaRoute');
const groupingRoutes = require('./routes/grouping');
const comparatorRoutes = require('./routes/comparatorRoutes');
app.use('/api/compare', comparatorRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/cautari', searchRoutes);
app.use('/api/recomandari', recomandariRoutes);
app.use('/api/istoric', istoricRouter);
app.use('/api/preturi', preturiRoutes);
app.use('/api/brands', brandRoutes);

const PORT = process.env.PORT || 5000;

const { scrapeLidl, scrapeLidlAll } = require('./scraper/scrapeLidl');
const { scrapeAuchan } = require('./scraper/scrapeAuchan');
const { scrapeMegaImage } = require('./scraper/scrapeMegaImage');

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);

  setTimeout(async () => {
    try {
      console.log('⏳ Scraping Auchan...');
      const produseAuchan = await scrapeAuchan();
      console.log(`✅ Auchan complet: ${produseAuchan.length} produse.`);

      console.log('⏳ Scraping Lidl...');
      const produseLidl = await scrapeLidl();
      console.log(`✅ Lidl complet: ${produseLidl.length} produse.`);

      await scrapeLidlAll();
      console.log(`✅ Lidl suplimentar complet.`);

      console.log('⏳ Scraping Mega Image...');
      const produseMega = await scrapeMegaImage();
      console.log(`✅ Mega complet: ${produseMega.length} produse.`);

    } catch (err) {
      console.error('❌ Eroare scraping:', err.message);
    }
  }, 1000);
});
