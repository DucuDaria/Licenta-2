// scrapeLidl.js
const puppeteer = require('puppeteer');
const { saveScrapedProducts } = require('../services/oracleService');

async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let totalHeight = 0;
      const distance = 300;
      const timer = setInterval(() => {
        const scrollHeight = document.body.scrollHeight;
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= scrollHeight) {
          clearInterval(timer);
          resolve();
        }
      }, 300);
    });
  });
}

async function scrapeFromUrl(url, categorie = 'Alimente și băuturi') {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  const allProducts = [];

  try {
    console.log(`⏳ Scraping: ${url}`);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await autoScroll(page);

    const links = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href*="/p/"]'));
      return anchors.map(a => a.href).filter((v, i, arr) => arr.indexOf(v) === i);
    });

    for (const link of links) {
      const prodPage = await browser.newPage();
      try {
        await prodPage.goto(link, { waitUntil: 'networkidle2', timeout: 60000 });
        await autoScroll(prodPage);

        const descriere = await prodPage.$eval('.ods-price__footer span', el => el.innerText.trim()).catch(() => null);

        const produs = await prodPage.evaluate((categorie, descriere) => {
          const titlu = document.querySelector('.heading__title')?.innerText.trim() || '';
          const brand = document.querySelector('.heading__brand')?.innerText.trim() || 'Generic';
          const priceRaw = document.querySelector('.ods-price__value')?.innerText.trim() || '';
          const priceMatch = priceRaw.match(/[\d,.]+/);
          const price = priceMatch ? parseFloat(priceMatch[0].replace(',', '.')) : null;
          const img = document.querySelector('img.image--no-zoom')?.getAttribute('src') || null;
          const link = window.location.href;

          return {
            name: titlu.trim(),
            brand,
            price,
            img,
            link,
            descriere,
            categorie
          };
        }, categorie, descriere);

        if (produs?.name && !isNaN(produs?.price)) {
          console.log(`✅ ${produs.name} | ${produs.price} lei | Descriere: ${produs.descriere}`);
          await saveScrapedProducts([produs], 1);
          allProducts.push(produs);
        }
      } catch (e) {
        console.warn(`⚠️ Eroare produs ${link}: ${e.message}`);
      } finally {
        await prodPage.close();
      }
    }
    return allProducts;
  } catch (err) {
    console.error(`❌ Eroare la scraping ${url}:`, err.message);
    return [];
  } finally {
    await browser.close();
  }
}

async function scrapeLidl() {
  return await scrapeFromUrl('https://www.lidl.ro/c/alimente-si-bauturi/s10068374', 'Alimente și băuturi');
}

async function scrapeLidlAll() {
  const urls = [
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071012',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=/10068374/10071045&offset=12',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=/10068374/10071681&offset=12',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=/10068374/10071017&offset=12',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071022',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=/10068374/10071012&offset=24',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071683',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071044',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071045',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?offset=24',
    'https://www.lidl.ro/c/alimente-si-bauturi/s10068374?category.id=%2F10068374%2F10071681'
  ];

  for (const url of urls) {
    await scrapeFromUrl(url, 'Alimente și băuturi');
  }
}

module.exports = {
  scrapeLidl,
  scrapeLidlAll
};

if (require.main === module) {
  (async () => {
    await scrapeLidl();
    await scrapeLidlAll();
    console.log('✅ Scraping Lidl complet pentru toate paginile.');
  })();
}