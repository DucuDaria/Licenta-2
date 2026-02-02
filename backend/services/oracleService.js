const oracledb = require('oracledb');
require('dotenv').config();

let pool;

async function initOraclePool() {
  if (!pool) {
    try {
      pool = await oracledb.createPool({
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        connectString: process.env.DB_CONNECTION_STRING,
        poolAlias: 'default'
      });
      console.log('✅ Pool Oracle creat cu succes (default).');
    } catch (err) {
      if (err.message.includes('NJS-046')) {
        console.warn('⚠️ Pool Oracle deja există. Folosim instanța existentă.');
      } else {
        throw err;
      }
    }
  }
}

async function getConnection() {
  if (!pool) {
    await initOraclePool();
  }
  return await oracledb.getConnection('default');
}


async function getProductsBySearchFromDB(termen, exactMatch = false) {
  const conn = await getConnection();

  try {
    if (!termen || termen.trim() === '') {
      return [];
    }

    const normTermeni = termen
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')         
      .replace(/[^a-z0-9\s]/g, ' ')            
      .split(' ')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    if (normTermeni.length === 0) return [];

    let conditions = '';
    const binds = {};

    if (exactMatch) {
      conditions = normTermeni.map((_, i) => `
        (
          REGEXP_LIKE(
            LOWER(REGEXP_REPLACE(TRANSLATE(denumire, 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]')),
            '(^| )' || :term${i} || '( |$)'
          )
          OR
          REGEXP_LIKE(
            LOWER(REGEXP_REPLACE(TRANSLATE(descriere, 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]')),
            '(^| )' || :term${i} || '( |$)'
          )
        )
      `).join(' AND ');

      normTermeni.forEach((cuv, i) => {
        binds[`term${i}`] = cuv;
      });

    } else {
      conditions = normTermeni.map((_, i) => `
        (
          LOWER(REGEXP_REPLACE(TRANSLATE(denumire, 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]', '')) LIKE :term${i}
          OR LOWER(REGEXP_REPLACE(TRANSLATE(descriere, 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]', '')) LIKE :term${i}
        )
      `).join(' AND ');

      normTermeni.forEach((cuv, i) => {
        binds[`term${i}`] = `%${cuv}%`;
      });
    }

    const sql = `
      SELECT id_produs, denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie
      FROM produse
      WHERE ${conditions}
      FETCH FIRST 100 ROWS ONLY
    `;

    const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return result.rows;

  } catch (err) {
    console.error('Eroare la interogare:', err);
    return [];
  } finally {
    await conn.close();
  }
}

async function getAllMagazine() {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT ID_MAGAZIN, NUME_MAGAZIN, ORAS, LATITUDINE, LONGITUDINE FROM MAGAZINE`
  );
  await conn.close();

  return result.rows.map(([id, nume, oras, lat, lng]) => ({
    id,
    nume,
    oras,
    latitudine: lat,
    longitudine: lng
  }));
}


async function getCategoriiByIdProduse(iduri) {
  const conn = await getConnection();
  try {
    const placeholders = iduri.map((_, i) => `:id${i}`).join(', ');
    const binds = {};
    iduri.forEach((id, i) => {
      binds[`id${i}`] = id;
    });

    const result = await conn.execute(
      `SELECT DISTINCT categorie FROM produse WHERE id_produs IN (${placeholders})`,
      binds
    );

    return result.rows.map(([categorie]) => categorie);
  } finally {
    await conn.close();
  }
}

async function getProductsByBrandAndTermenFromDB(brand, termen) {
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      `SELECT id_produs, denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie
       FROM produse
       WHERE LOWER(denumire) LIKE '%' || LOWER(:termen) || '%'
         AND LOWER(brand) = LOWER(:brand)`,
      { brand, termen }
    );

    return result.rows.map(([id, denumire, pret, link, id_magazin, poza_url, brand, descriere, categorie]) => ({
      id,
      denumire,
      pret,
      link_cumparare: link,
      id_magazin,
      poza_url,
      brand,
      descriere,
      categorie
    }));
  } finally {
    await conn.close();
  }
}

async function getRecomandariPeBazaCautarii(id, termen) {
  const conn = await getConnection();
  try {
    const result = await conn.execute(
      `SELECT id_produs, denumire, pret, link_cumparare, id_magazin
       FROM produse
       WHERE id_magazin = :id
         AND LOWER(denumire) NOT LIKE '%' || LOWER(:termen) || '%'
       ORDER BY DBMS_RANDOM.VALUE
       FETCH FIRST 5 ROWS ONLY`,
      { id, termen }
    );

    return result.rows.map(([id, denumire, pret, link, id_magazin]) => ({
      id,
      denumire,
      pret,
      link_cumparare: link,
      id_magazin
    }));
  } finally {
    await conn.close();
  }
}

async function saveScrapedProducts(produse, idMagazin = 1) {
  const conn = await getConnection();

  const insertSQL = `
    INSERT INTO produse (denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie)
    VALUES (:denumire, :pret, :link_cumparare, :id_magazin, :poza_url, :brand, :descriere, :categorie)
  `;

  const updateSQL = `
    UPDATE produse SET
      pret          = :pret,
      link_cumparare= :link_cumparare,
      poza_url      = :poza_url,
      descriere     = :descriere,
      categorie     = :categorie
    WHERE LOWER(denumire) = LOWER(:denumire)
      AND LOWER(brand)    = LOWER(:brand)
      AND id_magazin      = :id_magazin
  `;

  const checkDuplicateSQL = `
    SELECT COUNT(*) FROM produse
    WHERE LOWER(denumire) = LOWER(:denumire)
      AND LOWER(brand)    = LOWER(:brand)
      AND id_magazin      = :id_magazin
  `;

  let createCnt = 0;
  let updateCnt = 0;

  for (const p of produse) {
    let pret = typeof p.price === 'string'
      ? parseFloat(p.price.replace(',', '.'))
      : p.price;

    if (!p.name || isNaN(pret)) {
      console.warn(`⚠️ Ignorat produs invalid: ${p.name} | Pret brut: ${p.price}`);
      continue;
    }

    try {
      const check = await conn.execute(checkDuplicateSQL, {
        denumire: p.name.trim(),
        brand: p.brand || 'Generic',
        id_magazin: idMagazin
      });

      const alreadyExists = check.rows[0][0] > 0;

      if (alreadyExists) {
        await conn.execute(updateSQL, {
          denumire:      p.name.trim(),
          brand:         p.brand || 'Generic',
          id_magazin:    idMagazin,
          pret,
          link_cumparare: p.link,
          poza_url:       p.img || null,
          descriere:      p.descriere || null,
          categorie:      p.categorie || null
        }, { autoCommit: false });
        updateCnt++;
        console.log(`🔁 Actualizat: ${p.name}`);
      } else {
        await conn.execute(insertSQL, {
          denumire: p.name.trim(),
          pret,
          link_cumparare: p.link,
          id_magazin: idMagazin,
          poza_url: p.img || null,
          brand: p.brand || 'Generic',
          descriere: p.descriere || null,
          categorie: p.categorie || null
        }, { autoCommit: false });
        createCnt++;
        console.log(`✅ Produs nou: ${p.name}`);
      }

    } catch (e) {
      console.warn(`⚠️ Eroare la procesare produs: ${p.name} | ${e.message}`);
    }
  }

  await conn.commit();
  await conn.close();
  console.log(`✅ TOTAL produse noi salvate: ${createCnt}`);
  console.log(`🔁 TOTAL produse actualizate: ${updateCnt}`);
}



const termeniGenerici = [
  'banane', 'cartofi', 'ceapa', 'ceapă', 'rosii', 'roșii', 'morcovi',
  'usturoi', 'salata', 'ardei', 'castraveti', 'mere', 'afine', 'piersici', 'pere', 'dovlecei'
];
const subtipuriFixe = {
  'ardei': ['ardei gras rosu', 'ardei gras verde', 'ardei kapia', 'ardei rosu california']
};


function esteGeneric(numeProdus) {
  const normalizat = numeProdus.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return termeniGenerici.some(t => normalizat.includes(t));
}


async function getSubtipuriByTermen(termen) {
  const conn = await getConnection();
  try {
    const normalizat = termen.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    const isGeneric = termeniGenerici.includes(normalizat);

    const result = await conn.execute(
      `SELECT DISTINCT denumire FROM produse WHERE LOWER(denumire) LIKE '%' || LOWER(:termen) || '%'`,
      [termen.toLowerCase()]
    );

    const tipuri = new Set();

    for (const [denumire] of result.rows) {
      const info = extractInfo(denumire, '', '');
      if (info.tip && info.tip.includes(normalizat)) {
        tipuri.add(info.tip);
      }
    }

    if (isGeneric) {
      const predefinite = subtipuriFixe[normalizat] || [];
      predefinite.forEach(t => tipuri.add(t));
      return [...tipuri].sort();
    }

    return [...tipuri].length > 0 ? [...tipuri] : [termen];
  } catch (err) {
    console.error('Eroare SQL în getSubtipuriByTermen:', err);
    return [];
  } finally {
    await conn.close();
  }
}

async function getProductsByTipNormalizat(tip) {
  const connection = await getConnection();
  const result = await connection.execute(
    `SELECT id_produs, denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie 
     FROM produse 
     WHERE LOWER(denumire) LIKE '%' || LOWER(:tip) || '%'`,
    [tip],
    { outFormat: oracledb.OUT_FORMAT_OBJECT }
  );
  await connection.close();

  return result.rows.map(row => ({
    id: row.ID_PRODUS,
    denumire: row.DENUMIRE,
    pret: row.PRET,
    link_cumparare: row.LINK_CUMPARARE,
    id_magazin: row.ID_MAGAZIN,
    poza_url: row.POZA_URL,
    brand: row.BRAND,
    descriere: row.DESCRIERE,
    categorie: row.CATEGORIE
  }));
}

const { extractInfo, normalizeText } = require('../normalize');

async function getProductsByTipNormalizat(tip) {
  const connection = await getConnection();
  const result = await connection.execute(
    `SELECT id_produs, denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie 
     FROM produse 
     WHERE REGEXP_LIKE(
       REGEXP_REPLACE(TRANSLATE(LOWER(denumire), 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]'),
       '\\b' || LOWER(:tip) || '\\b'
     )`,
    { tip: tip.toLowerCase() },
    { outFormat: oracledb.OUT_FORMAT_OBJECT }
  );
  await connection.close();

  return result.rows.map(row => ({
    id: row.ID_PRODUS,
    denumire: row.DENUMIRE,
    pret: row.PRET,
    link_cumparare: row.LINK_CUMPARARE,
    id_magazin: row.ID_MAGAZIN,
    poza_url: row.POZA_URL,
    brand: row.BRAND,
    descriere: row.DESCRIERE,
    categorie: row.CATEGORIE
  }));
}


async function getMediaPretPeTermen(termen) {
  const conn = await getConnection();

  const result = await conn.execute(`
    SELECT pret, denumire, descriere FROM produse WHERE pret IS NOT NULL
  `);

  await conn.close();

  const produse = result.rows.map(([pret, denumire, descriere]) => ({
    pret,
    denumire,
    descriere
  }));

  const termenNorm = removeDiacritics(normalizeText(termen).toLowerCase());
  const cuvinte = termenNorm.split(' ').filter(Boolean); 

  const potrivite = produse.filter(p => {
    const textDenumire = removeDiacritics(normalizeText(p.denumire || '').toLowerCase());
    const textDescriere = removeDiacritics(normalizeText(p.descriere || '').toLowerCase());
    return cuvinte.every(cuv =>
      textDenumire.includes(cuv) || textDescriere.includes(cuv)
    );
  });

  if (potrivite.length === 0) return 0;

  const total = potrivite.reduce((acc, p) => acc + p.pret, 0);
  return parseFloat((total / potrivite.length).toFixed(2));
}

async function getBranduriByTermen(termen) {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT DISTINCT brand
     FROM produse
     WHERE LOWER(denumire) LIKE :termen`,
    {
      termen: `%${termen.toLowerCase()}%`
    }
  );
  await conn.close();
  return result.rows.map(row => row[0]).filter(Boolean);
}

function removeDiacritics(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

async function getAllProductsFromDB(termen = null) {
  const conn = await getConnection();
  let sql = `
    SELECT id_produs, denumire, pret, link_cumparare, id_magazin, poza_url, brand, descriere, categorie
    FROM produse
  `;
  let binds = {};

  if (termen) {
    const termenNorm = termen.toLowerCase();
    sql += ` WHERE REGEXP_LIKE(
      REGEXP_REPLACE(TRANSLATE(LOWER(denumire), 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]'),
      '\\b' || :termen || '\\b'
    ) OR REGEXP_LIKE(
      REGEXP_REPLACE(TRANSLATE(LOWER(descriere), 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]'),
      '\\b' || :termen || '\\b'
    )`;
    binds.termen = termenNorm;
  }

  const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
  await conn.close();

  return result.rows.map(row => ({
    id: row.ID_PRODUS,
    denumire: row.DENUMIRE,
    pret: row.PRET,
    link_cumparare: row.LINK_CUMPARARE,
    id_magazin: row.ID_MAGAZIN,
    poza_url: row.POZA_URL,
    brand: row.BRAND,
    descriere: row.DESCRIERE,
    categorie: row.CATEGORIE
  }));
}


async function getIstoricPreturiCalculat(termen) {
  const conn = await getConnection();
  const termenNorm = normalizeText(termen);

  const result = await conn.execute(`
    SELECT denumire_produs, IANUARIE, FEBRUARIE, MARTIE, APRILIE, MAI, IUNIE,
           IULIE, AUGUST, SEPTEMBRIE, OCTOMBRIE, NOIEMBRIE, DECEMBRIE
    FROM istoric_preturi
    WHERE REGEXP_REPLACE(
            TRANSLATE(LOWER(denumire_produs),
                      'ăâîșțĂÂÎȘȚ',
                      'aaistaaist'),
            '[^a-z0-9 ]', '') LIKE '%' || :termen || '%'
  `, { termen: termenNorm });

  await conn.close();

  if (!result.rows || result.rows.length === 0) return [];

  const luni = [
    "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
    "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
  ];

  return result.rows.map(([denumire, ...valori]) => ({
    tip: denumire,
    istoric: luni.map((luna, i) => ({
      luna,
      pret_mediu: parseFloat(valori[i])
    }))
  }));
}
async function salveazaIstoricPreturi(termen) {
  const produse = await getAllProductsFromDB(); 

  const cuvinte = normalizeText(termen).toLowerCase().split(' ').filter(Boolean);
  if (cuvinte.length === 0 || produse.length === 0) {
    console.warn(`⚠️ Termen gol sau fără produse.`);
    return;
  }

  const potrivite = produse.filter(p => {
    const text = normalizeText(`${p.denumire} ${p.descriere || ''}`).toLowerCase();
    return cuvinte.every(cuv => text.includes(cuv));
  });

  if (potrivite.length === 0) {
    console.warn(`⚠️ Nicio potrivire pentru „${termen}”`);
    return;
  }

  const preturi = potrivite.map(p => p.pret);
  const categorii = potrivite.map(p => p.categorie).filter(Boolean);
  const categorie = (categorii[0] || '').trim();
  const ipc = IPC_MAP[categorie] || IPC_MAP.default;

  const istorice = preturi.map(pretFinal => {
    let curent = pretFinal;
    const istoric = [];
    for (let i = 11; i >= 0; i--) {
      curent = curent / (1 + ipc[i]);
      istoric.unshift(+curent.toFixed(2));
    }
    return istoric;
  });

  const mediiLunare = luni.map((_, idx) => {
    const total = istorice.reduce((suma, ist) => suma + ist[idx], 0);
    return +(total / istorice.length).toFixed(2);
  });

  const conn = await getConnection();

  const denumire = normalizeText(termen).toLowerCase();
  const check = await conn.execute(
    `SELECT COUNT(*) FROM istoric_preturi WHERE LOWER(denumire_produs) = :denumire`,
    { denumire }
  );
  const exista = check.rows[0][0] > 0;

  const bind = {
    denumire,
    ...luni.reduce((acc, luna, idx) => {
      acc[luna.toLowerCase()] = mediiLunare[idx];
      return acc;
    }, {})
  };

  if (exista) {
    await conn.execute(`
      UPDATE istoric_preturi SET
        ianuarie = :ianuarie, februarie = :februarie, martie = :martie, aprilie = :aprilie,
        mai = :mai, iunie = :iunie, iulie = :iulie, august = :august,
        septembrie = :septembrie, octombrie = :octombrie, noiembrie = :noiembrie, decembrie = :decembrie
      WHERE LOWER(denumire_produs) = :denumire
    `, bind, { autoCommit: true });
    console.log(`🔁 Istoric actualizat pentru „${termen}”`);
  } else {
    await conn.execute(`
      INSERT INTO istoric_preturi (
        denumire_produs, ianuarie, februarie, martie, aprilie, mai, iunie,
        iulie, august, septembrie, octombrie, noiembrie, decembrie
      ) VALUES (
        :denumire, :ianuarie, :februarie, :martie, :aprilie, :mai, :iunie,
        :iulie, :august, :septembrie, :octombrie, :noiembrie, :decembrie
      )
    `, bind, { autoCommit: true });
    console.log(`✅ Istoric salvat pentru „${termen}”`);
  }

  await conn.close();
}

async function getIstoricMediePeTermen(termen) {
  let connection;

  try {
    connection = await getConnection();

    const normalize = (text) =>
      text
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9 ]/g, '');

    const termenNormalizat = normalize(termen);
    const cuvinte = termenNormalizat.split(' ').filter(Boolean);

    if (cuvinte.length === 0) return [];

    const likeConditii = cuvinte
      .map((_, i) => `
        LOWER(REGEXP_REPLACE(TRANSLATE(denumire_produs, 'ăâîșțĂÂÎȘȚ', 'aaistaaist'), '[^a-z0-9 ]')) LIKE :term${i}
      `)
      .join(' AND ');

    const binds = {};
    cuvinte.forEach((cuv, i) => {
      binds[`term${i}`] = `%${cuv}%`;
    });

    const sql = `
      SELECT
        AVG(IANUARIE) AS IANUARIE,
        AVG(FEBRUARIE) AS FEBRUARIE,
        AVG(MARTIE) AS MARTIE,
        AVG(APRILIE) AS APRILIE,
        AVG(MAI) AS MAI,
        AVG(IUNIE) AS IUNIE,
        AVG(IULIE) AS IULIE,
        AVG(AUGUST) AS AUGUST,
        AVG(SEPTEMBRIE) AS SEPTEMBRIE,
        AVG(OCTOMBRIE) AS OCTOMBRIE,
        AVG(NOIEMBRIE) AS NOIEMBRIE,
        AVG(DECEMBRIE) AS DECEMBRIE
      FROM ISTORIC_PRETURI
      WHERE ${likeConditii}
    `;

    const result = await connection.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT
    });

    const row = result.rows?.[0];
    if (!row) return [];

    const luni = [
      "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
      "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
    ];

    return luni.map(luna => {
      const val = row[luna.toUpperCase()];
      return {
        luna,
        pret_mediu: val != null ? parseFloat(val.toFixed(2)) : null
      };
    });
  } catch (err) {
    console.error('❌ Eroare în getIstoricMediePeTermen:', err);
    return [];
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("❌ Eroare la închiderea conexiunii:", err);
      }
    }
  }
}

async function cautaDenumiriApropiate(termen) {
  const conn = await getConnection();
  try {
    const result = await conn.execute(`
      SELECT DISTINCT denumire
      FROM produse
      WHERE LOWER(denumire) LIKE '%' || :termen || '%'
      FETCH FIRST 5 ROWS ONLY
    `, { termen: termen.toLowerCase() });

    return result.rows.map(([den]) => den);
  } catch (err) {
    console.error('❌ Eroare în cautaDenumiriApropiate:', err);
    return [];
  } finally {
    await conn.close();
  }
}


const IPC_MAP = {
  'Fructe și legume':   [0.015, 0.012, 0.010, 0.018, 0.013, 0.009, 0.007, 0.014, 0.011, 0.006, 0.017, 0.012],
  'Lactate și ouă':     [0.012, 0.010, 0.008, 0.014, 0.010, 0.007, 0.005, 0.012, 0.009, 0.004, 0.015, 0.010],
  'Mezeluri, carne și ready meal': [0.016, 0.014, 0.012, 0.018, 0.011, 0.010, 0.006, 0.013, 0.010, 0.005, 0.017, 0.012],
  'Pâine, cafea, cereale și mic dejun': [0.014, 0.012, 0.011, 0.017, 0.012, 0.008, 0.006, 0.013, 0.011, 0.005, 0.016, 0.011],
  'Dulciuri și snacks': [0.013, 0.011, 0.009, 0.016, 0.010, 0.007, 0.005, 0.012, 0.009, 0.004, 0.015, 0.010],
  'Băuturi':             [0.010, 0.009, 0.008, 0.012, 0.009, 0.006, 0.004, 0.010, 0.008, 0.003, 0.013, 0.009],
  'Apă și sucuri':       [0.009, 0.008, 0.007, 0.011, 0.008, 0.005, 0.003, 0.009, 0.007, 0.002, 0.012, 0.008],
  'Produse congelate':   [0.013, 0.011, 0.009, 0.015, 0.011, 0.008, 0.006, 0.013, 0.010, 0.005, 0.016, 0.011],
  'Ingrediente culinare':[0.011, 0.010, 0.008, 0.014, 0.010, 0.007, 0.005, 0.012, 0.009, 0.004, 0.014, 0.010],
  default:               [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01]
};


const luni = [
  "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
  "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
];

async function getIstoricPreturiCalculat(termen) {
  const conn = await getConnection();

  const termeniSeparati = normalizeText(termen).split(' ').filter(Boolean);
  if (!termeniSeparati.length) {
    await conn.close();
    return [];
  }

  const likeConditions = termeniSeparati
    .map((_, idx) => `(LOWER(REPLACE(denumire, 'ă', 'a')) LIKE :term${idx} OR LOWER(REPLACE(descriere, 'ă', 'a')) LIKE :term${idx})`)
    .join(' AND ');

  const binds = termeniSeparati.reduce((acc, val, idx) => {
    acc[`term${idx}`] = `%${val}%`;
    return acc;
  }, {});

  const sql = `
    SELECT pret, categorie
    FROM produse
    WHERE ${likeConditions}
      AND pret IS NOT NULL
  `;

  const result = await conn.execute(sql, binds);
  await conn.close();

  if (result.rows.length === 0) return [];

  const preturi = result.rows.map(([pret]) => pret);
  const categorii = result.rows.map(([_, cat]) => cat).filter(Boolean);
  const categorie = (categorii[0] || '').trim();
  const ipc = IPC_MAP[categorie] || IPC_MAP.default;

  const toateIstoricele = preturi.map(pretFinal => {
    let curent = pretFinal;
    const istoric = [];
    for (let i = 11; i >= 0; i--) {
      curent = curent / (1 + ipc[i]);
      istoric.unshift(+curent.toFixed(2));
    }
    return istoric;
  });

  const mediiLunare = luni.map((luna, idx) => {
    const total = toateIstoricele.reduce((suma, ist) => suma + ist[idx], 0);
    return {
      luna,
      pret_mediu: +(total / toateIstoricele.length).toFixed(2)
    };
  });

  return mediiLunare;
}

async function salveazaIstoricPreturi(termenOriginal) {
  const termen = normalizeTerm(termenOriginal);
  const produse = await getAllProductsFromDB(termen);

  if (!produse || produse.length === 0) {
    console.warn(`⚠️ Nicio potrivire de produs pentru „${termenOriginal}”`);
    return;
  }

  const grupatePeTip = {};

  for (const p of produse) {
    const info = extractInfo(p.denumire, p.brand || '', p.descriere || '');
    if (!info.tip) continue;
    const tip = normalizeTerm(info.tip);
    if (!grupatePeTip[tip]) grupatePeTip[tip] = [];
    grupatePeTip[tip].push(p);
  }

  const conn = await getConnection();

  try {
    for (const tip in grupatePeTip) {
      const istoric = await getIstoricPreturiCalculat(tip);
      if (!istoric.length) continue;

      const bind = {
        denumire: tip,
        ...istoric.reduce((acc, obj) => {
          const numeLuna = obj.luna.toLowerCase();
          acc[numeLuna] = obj.pret_mediu;
          return acc;
        }, {})
      };

      const check = await conn.execute(
        `SELECT COUNT(*) FROM istoric_preturi WHERE LOWER(denumire_produs) = LOWER(:denumire)`,
        { denumire: tip }
      );

      const exista = check.rows[0][0] > 0;

      if (exista) {
        await conn.execute(`
          UPDATE istoric_preturi SET
            ianuarie = :ianuarie, februarie = :februarie, martie = :martie, aprilie = :aprilie,
            mai = :mai, iunie = :iunie, iulie = :iulie, august = :august,
            septembrie = :septembrie, octombrie = :octombrie, noiembrie = :noiembrie, decembrie = :decembrie
          WHERE LOWER(denumire_produs) = LOWER(:denumire)
        `, bind, { autoCommit: false });
      } else {
        await conn.execute(`
          INSERT INTO istoric_preturi (
            denumire_produs, ianuarie, februarie, martie, aprilie, mai, iunie,
            iulie, august, septembrie, octombrie, noiembrie, decembrie
          ) VALUES (
            :denumire, :ianuarie, :februarie, :martie, :aprilie, :mai, :iunie,
            :iulie, :august, :septembrie, :octombrie, :noiembrie, :decembrie
          )
        `, bind, { autoCommit: false });
      }

      console.log(`✅ Salvat istoric IPC pentru: ${tip}`);
    }

    await conn.commit();
  } catch (err) {
    console.error('❌ Eroare la salvare istoric:', err);
    await conn.rollback();
  } finally {
    await conn.close();
  }
}

async function getIstoricPreturiByProductName(numeProdus) {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT IANUARIE, FEBRUARIE, MARTIE, APRILIE, MAI, IUNIE,
            IULIE, AUGUST, SEPTEMBRIE, OCTOMBRIE, NOIEMBRIE, DECEMBRIE
     FROM istoric_preturi 
     WHERE LOWER(denumire_produs) = :nume`,
    { nume: numeProdus.toLowerCase() }
  );
  await conn.close();

  if (result.rows.length === 0) return [];

  const luni = [
    "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
    "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
  ];

  return luni.map((luna, i) => ({
    luna,
    pret_mediu: parseFloat(result.rows[0][i])
  }));
}
async function salveazaIstoricPreturiCategorie(categorie) {
  const conn = await getConnection();

  if (!categorie) {
    console.warn('⚠️ Categorie invalidă.');
    await conn.close();
    return;
  }

  const ipc = IPC_MAP[categorie.trim()] || IPC_MAP.default;

  const produseResult = await conn.execute(
    `SELECT pret FROM produse WHERE LOWER(categorie) = LOWER(:categorie) AND pret IS NOT NULL`,
    { categorie }
  );

  if (!produseResult.rows.length) {
    console.warn(`⚠️ Nu există produse cu preț în categoria: ${categorie}`);
    await conn.close();
    return;
  }

  const preturi = produseResult.rows.map(([pret]) => pret);

  const toateIstoricele = preturi.map(pretFinal => {
    let curent = pretFinal;
    const istoric = [];
    for (let i = 11; i >= 0; i--) {
      curent = curent / (1 + ipc[i]);
      istoric.unshift(+curent.toFixed(2));
    }
    return istoric;
  });

  const mediiLunare = luni.map((_, idx) => {
    const total = toateIstoricele.reduce((suma, ist) => suma + ist[idx], 0);
    return +(total / toateIstoricele.length).toFixed(2);
  });

  const denumireFinala = `media ${categorie.toLowerCase()}`;

  const check = await conn.execute(
    `SELECT COUNT(*) FROM istoric_preturi WHERE LOWER(denumire_produs) = LOWER(:denumire)`,
    { denumire: denumireFinala }
  );

  const exista = check.rows[0][0] > 0;

  const bind = {
    denumire: denumireFinala,
    ...luni.reduce((acc, luna, idx) => {
      acc[luna.toLowerCase()] = mediiLunare[idx];
      return acc;
    }, {})
  };

  if (exista) {
    await conn.execute(`
      UPDATE istoric_preturi SET
        ianuarie = :ianuarie, februarie = :februarie, martie = :martie, aprilie = :aprilie,
        mai = :mai, iunie = :iunie, iulie = :iulie, august = :august,
        septembrie = :septembrie, octombrie = :octombrie, noiembrie = :noiembrie, decembrie = :decembrie
      WHERE LOWER(denumire_produs) = LOWER(:denumire)
    `, bind, { autoCommit: true });
    console.log(`🔁 Istoric actualizat pentru categorie „${categorie}”`);
  } else {
    await conn.execute(`
      INSERT INTO istoric_preturi (
        denumire_produs, ianuarie, februarie, martie, aprilie, mai, iunie,
        iulie, august, septembrie, octombrie, noiembrie, decembrie
      ) VALUES (
        :denumire, :ianuarie, :februarie, :martie, :aprilie, :mai, :iunie,
        :iulie, :august, :septembrie, :octombrie, :noiembrie, :decembrie
      )
    `, bind, { autoCommit: true });
    console.log(`✅ Istoric salvat pentru categorie „${categorie}”`);
  }

  await conn.close();
}



module.exports = {
  getConnection,
  getProductsBySearchFromDB,
  getAllMagazine,
  getCategoriiByIdProduse,
  getIstoricPreturiByProductName,
  getProductsByBrandAndTermenFromDB,
  getBranduriByTermen,
  getRecomandariPeBazaCautarii,
  saveScrapedProducts,
  getSubtipuriByTermen, 
  esteGeneric,
  getProductsByTipNormalizat,
  getAllProductsFromDB,
  getMediaPretPeTermen,
  getIstoricPreturiCalculat,
  salveazaIstoricPreturi,
  salveazaIstoricPreturiCategorie, 
  getIstoricMediePeTermen, 
  cautaDenumiriApropiate
};
