// scrapeMegaImage.js
const puppeteer = require('puppeteer');
const { saveScrapedProducts } = require('../services/oracleService');

const categories = [
  { name: 'Fructe și legume',  baseUrl: 'https://www.mega-image.ro/Fructe-si-legume-proaspete/c/001?pageNumber=' },
  { name: 'Lactate și ouă',    baseUrl: 'https://www.mega-image.ro/Lactate-si-oua/c/002?pageNumber=' },
  { name: 'Mezeluri, carne și ready meal', baseUrl: 'https://www.mega-image.ro/Mezeluri-carne-si-ready-meal/c/003?pageNumber=' },
  { name: 'Produse congelate', baseUrl: 'https://www.mega-image.ro/Produse-congelate/c/004?pageNumber=' },
  { name: 'Pâine, cafea, cereale și mic dejun', baseUrl: 'https://www.mega-image.ro/Paine-cafea-cereale-si-mic-dejun/c/005?pageNumber=' },
  { name: 'Dulciuri și snacks', baseUrl: 'https://www.mega-image.ro/Dulciuri-si-snacks/c/006?pageNumber=' },
  { name: 'Ingrediente culinare', baseUrl: 'https://www.mega-image.ro/Ingrediente-culinare/c/007?pageNumber=' },
  { name: 'Apă și sucuri',       baseUrl: 'https://www.mega-image.ro/Apa-si-sucuri/c/008?pageNumber=' },
  { name: 'Băuturi',             baseUrl: 'https://www.mega-image.ro/Bauturi/c/009?q=%3Arelevance&sort=relevance&pageNumber=' }
];


async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise(resolve => {
      let totalHeight = 0;
      const distance = 300;
      const timer = setInterval(() => {
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= document.body.scrollHeight) {
          clearInterval(timer);
          resolve();
        }
      }, 300);
    });
  });
}


function prelucreazaProdus(rawBrand, rawName) {
  let name = rawName?.trim() || '';
  let brand = 'Generic';
  let descriere = null;

  const brandTrim = rawBrand?.trim() || '';

  
  if (/^\([^)]*\)$/.test(brandTrim)) {
    descriere = brandTrim.slice(1, -1).trim(); 
    brand = 'Generic';
  } else {
    brand = brandTrim;

   
    const qty = name.match(/(\d+[.,]?\d*\s?(g|kg|ml|l|buc\.?))/i);
    if (qty) {
      descriere = qty[0].trim();
      name = name.replace(qty[0], '').trim();
    } else {
      
      descriere = 'per bucată / kg';
    }
  }

  return { brand, name, descriere };
}


async function scrapeMegaImageCategorie(url, categorie = 'Fructe și legume') {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--ignore-certificate-errors'],
    ignoreHTTPSErrors: true
  });

  const page = await browser.newPage();
  const toate = [];

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('.product-item');
    await autoScroll(page);

    const produse = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.product-item')).map(card => ({
        brand: card.querySelector('[data-testid="product-brand"]')?.innerText.trim() || '',
        name:  card.querySelector('[data-testid="product-name"]')?.innerText.trim() || '',
        pretText: card.querySelector('[data-testid="product-block-price"]')?.innerText || '',
        img:   card.querySelector('img')?.src || '',
        link:  card.querySelector('a')?.href || ''
      }))
    );

    for (const raw of produse) {
      const priceMatch = raw.pretText.match(/\d+[.,]?\d*/);
      const price = priceMatch ? parseFloat(priceMatch[0].replace(',', '.')) : null;
      if (!raw.name || price == null) continue;

      const { name, descriere, brand } = prelucreazaProdus(raw.brand, raw.name);

      const produsFinal = {
        name,
        brand,
        price,
        img: raw.img,
        link: raw.link,
        descriere,
        categorie
      };

      console.log(`✅ Scraped: ${brand} | ${name} | ${price} lei | ${descriere || '—'}`);
      await saveScrapedProducts([produsFinal], 3);
      toate.push(produsFinal);
    }
  } catch (e) {
    console.error('❌ Eroare la scrapingul categoriei:', e.message);
  } finally {
    await browser.close();
  }
  return toate;
}


async function scrapeMegaImage() {
  const toate = [];

  for (const cat of categories) {
    for (let p = 1; p <= 50; p++) {
      const url = `${cat.baseUrl}${p}`;
      console.log(`⏳ Scraping ${cat.name} – pagina ${p}…`);

      const rez = await scrapeMegaImageCategorie(url, cat.name);
      if (rez.length === 0) break;
      toate.push(...rez);
    }
  }
  return toate;
}

module.exports = { scrapeMegaImage, scrapeMegaImageCategorie };

if (require.main === module) {
  (async () => {
    const produse = await scrapeMegaImage();
    console.log(`✅ Total produse Mega Image: ${produse.length}`);
  })();
}
