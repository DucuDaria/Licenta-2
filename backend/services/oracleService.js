const oracledb = require('oracledb');
require('dotenv').config();

// 📌 Obține conexiune
async function getConnection() {
  return await oracledb.getConnection({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectString: process.env.DB_CONNECTION_STRING
  });
}

// 🔍 Caută produse după termen
async function getProductsBySearchFromDB(termen) {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT id_produs, denumire, pret, link_cumparare, id_magazin 
     FROM produse 
     WHERE LOWER(denumire) LIKE :termen`,
    { termen: `%${termen.toLowerCase()}%` }
  );
  await conn.close();

  return result.rows.map(([id, denumire, pret, link, id_magazin]) => ({
    id,
    denumire,
    pret,
    link_cumparare: link,
    id_magazin
  }));
}

// 🌍 Magazin - toate locațiile pentru hartă
async function getAllMagazine() {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT ID_MAGAZIN, NUME_MAGAZIN, ORAS, LATITUDINE, LONGITUDINE 
     FROM MAGAZINE`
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

// ⭐ Produse complementare dacă userul are o băutură în favorite
async function getComplementareFromDB(uid) {
  const conn = await getConnection();
  const sql = `
    SELECT p.id_produs, p.denumire, p.pret, p.link_cumparare, p.id_magazin, p.categorie
    FROM produse p
    WHERE p.categorie IN ('fruct', 'panificatie', 'desert')
      AND EXISTS (
        SELECT 1
        FROM favorite f
        JOIN produse b ON f.produs_id = b.id_produs
        WHERE f.uid = :uid
          AND b.categorie = 'bautura'
      )
  `;
  const result = await conn.execute(sql, [uid]);
  await conn.close();

  return result.rows.map(([id, denumire, pret, link, id_magazin, categorie]) => ({
    id,
    denumire,
    pret,
    link_cumparare: link,
    id_magazin,
    categorie
  }));
}

// 📊 Grafic – toate produsele disponibile pentru selecție
async function getProduseCuMedii() {
  const conn = await getConnection();
  const result = await conn.execute(`
    SELECT DISTINCT PRODUS_ID, DENUMIRE 
    FROM tabel_preturi_mediu
  `);
  await conn.close();

  return result.rows.map(([id, denumire]) => ({ id, denumire }));
}

// 📈 Grafic – datele lunare pentru un produs
async function getGraficPentruProdus(id) {
  const conn = await getConnection();
  const result = await conn.execute(`
    SELECT LUNA, PRET_MEDIU
    FROM tabel_preturi_mediu
    WHERE PRODUS_ID = :id
    ORDER BY TO_NUMBER(LUNA)
  `, [id]);
  await conn.close();

  return result.rows.map(([luna, pret]) => ({
    LUNA: luna,
    PRET_MEDIU: parseFloat(pret)
  }));
}

module.exports = {
  getConnection,
  getProductsBySearchFromDB,
  getAllMagazine,
  getComplementareFromDB,
  getProduseCuMedii,
  getGraficPentruProdus
};
