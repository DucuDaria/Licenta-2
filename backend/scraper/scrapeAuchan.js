const puppeteer = require('puppeteer');
const { saveScrapedProducts } = require('../services/oracleService');

const categories = [
  {
    name: 'Fructe și legume',
    baseUrl: 'https://www.auchan.ro/fructe-si-legume/c?initialMap=category-1&initialQuery=fructe-si-legume&map=category-1,category-3,category-3,category-3,category-3,category-3&order=OrderByBestDiscountDESC&page=1&query=/fructe-si-legume/fructe-bio/fructe-proaspete/legume-bio/legume-proaspete/salate&searchState'
  },
  {
    name: 'Lactate, carne, mezeluri & pește',
    baseUrl: 'https://www.auchan.ro/lactate-carne-mezeluri---peste/c?page=1'
  },
  {
    name: 'Băcănie',
    baseUrl: 'https://www.auchan.ro/bacanie/c?page=1'
  },
  {
    name: 'Băuturi și tutun',
    baseUrl: 'https://www.auchan.ro/bauturi-si-tutun/c?page=1'
  },
  {
    name: 'Brutărie, cofetărie & gastro',
    baseUrl: 'https://www.auchan.ro/brutarie-cofetarie-gastro/c?page=1'
  },
  {
    name: 'Congelate',
    baseUrl: 'https://www.auchan.ro/congelate/c?page=1'
  }
];

function separaNumeSiDescriere(titlu) {
  const match = titlu.match(/(\d+[.,]?\d*\s?(g|kg|ml|l|buc|buc\.?))/i);
  if (!match) return { nume: titlu.trim(), descriere: null };
  const descriere = match[0].trim();
  const nume = titlu.replace(match[0], '').trim();
  return { nume, descriere };
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function autoScrollAndClick(page) {
  let attempts = 0;
  while (attempts < 15) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await wait(1000);

    const btnHandle = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find(b => b.textContent?.toUpperCase().includes('ARATĂ MAI MULT')) || null;
    });

    const exists = await page.evaluate(b => !!b, btnHandle);
    if (exists) {
      try {
        await btnHandle.click();
        await wait(1500);
        attempts = 0;
      } catch {
        attempts++;
      }
    } else {
      attempts++;
    }
  }
}

async function scrapeAuchanCategorie(url, categorie) {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const allProducts = [];

  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await autoScrollAndClick(page);

    const produse = await page.evaluate((cat, fnStr) => {
      const separaNumeSiDescriere = new Function('return ' + fnStr)();

      const cards = Array.from(document.querySelectorAll('.vtex-product-summary-2-x-container'));
      return cards.map(card => {
        const rawTitle = card.querySelector('.vtex-product-summary-2-x-productBrand')?.innerText.trim() || '';
        const { nume, descriere } = separaNumeSiDescriere(rawTitle);

        const priceEl = card.querySelector('.vtex-product-price-1-x-sellingPriceValue, .vtex-product-price-1-x-spotPrice, .vtex-product-price-1-x-currencyContainer');
        const priceText = priceEl?.innerText?.trim();
        const match = priceText?.match(/([\d,.]+)/);
        const price = match ? parseFloat(match[1].replace(',', '.')) : null;

        const linkRel = card.querySelector('.vtex-product-summary-2-x-clearLink')?.getAttribute('href');
        const img = card.querySelector('.vtex-product-summary-2-x-imageNormal')?.getAttribute('src');

        return {
          name: nume,
          price,
          img: img || null,
          link: linkRel ? `https://www.auchan.ro${linkRel}` : null,
          brand: 'Auchan',
          descriere,
          categorie: cat
        };
      }).filter(p => p.name && !isNaN(p.price));
    }, categorie, separaNumeSiDescriere.toString());

    await saveScrapedProducts(produse, 4);
    allProducts.push(...produse);

  } catch (e) {
    console.error(`❌ Eroare la scraping (${categorie}):`, e.message);
  } finally {
    await browser.close();
  }

  return allProducts;
}

async function scrapeAuchan() {
  const toateProdusele = [];

  for (const cat of categories) {
    console.log(`⏳ Scraping categorie: ${cat.name}…`);
    const prodCat = await scrapeAuchanCategorie(cat.baseUrl, cat.name);
    toateProdusele.push(...prodCat);
  }

  return toateProdusele;
}


module.exports = { scrapeAuchan };

if (require.main === module) {
  (async () => {
    const produse = await scrapeAuchan();
    console.log(`✅ Total produse Auchan: ${produse.length}`);
  })();
}
