
const {
  getIstoricPreturiCalculat,
  salveazaIstoricPreturi,
  salveazaIstoricPreturiCategorie,
  getIstoricMediePeTermen
} = require('../services/oracleService');

const normalizeText = (str) =>
  str
    ?.normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\w\s]|_/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();


exports.getIstoricPreturi = async (req, res) => {
  const termenBrut = req.params.termen;

  if (!termenBrut || typeof termenBrut !== 'string') {
    return res.status(400).json({ error: '❗ Termen lipsă sau invalid.' });
  }

  const termenNormalizat = normalizeText(termenBrut);

  try {
    const istoric = await getIstoricPreturiCalculat(termenNormalizat);

    if (!Array.isArray(istoric) || istoric.length === 0) {
      return res.status(404).json({
        error: `⚠️ Istoricul nu a fost găsit pentru „${termenBrut}”`
      });
    }

    res.json(istoric);
  } catch (err) {
    console.error('❌ Eroare la încărcarea istoricului:', err);
    res.status(500).json({
      error: 'Eroare server la obținerea istoricului.'
    });
  }
};

exports.getIstoricMedieGenerica = async (req, res) => {
  const termenBrut = req.params.termen?.trim();
  if (!termenBrut) {
    return res.status(400).json({ error: '❗ Termenul este obligatoriu.' });
  }

  const termen = normalizeText(termenBrut);

  try {
    let istoric = await getIstoricMediePeTermen(termen);

    if (!Array.isArray(istoric) || istoric.length === 0) {
      await salveazaIstoricPreturi(termen);

      istoric = await getIstoricMediePeTermen(termen);

      if (!Array.isArray(istoric) || istoric.length === 0) {
        return res.status(404).json({ error: `⚠️ Nu s-a putut genera istoric pentru „${termenBrut}”` });
      }

      return res.status(200).json({ tip: termenBrut, istoric, generat: true });
    }

    res.status(200).json({ tip: termenBrut, istoric, generat: false });

  } catch (err) {
    console.error('❌ Eroare la calculul mediei pe termen generic:', err);
    res.status(500).json({ error: 'Eroare internă la calculul mediei.' });
  }
};


exports.postGenereazaIstoric = async (req, res) => {
  const termen = req.params.termen?.trim();

  if (!termen) {
    return res.status(400).json({ error: '❗ Termen lipsă sau invalid.' });
  }

  try {
    await salveazaIstoricPreturi(termen);
    res.status(200).json({ message: `✅ Istoric generat cu succes pentru „${termen}”` });
  } catch (err) {
    console.error('❌ Eroare la generarea istoricului:', err);
    res.status(500).json({ error: 'Eroare server la generarea istoricului.' });
  }
};


exports.postGenereazaIstoricPeCategorie = async (req, res) => {
  const termen = req.params.termen?.trim();

  if (!termen) {
    return res.status(400).json({ error: '❗ Termen lipsă sau invalid.' });
  }

  try {
    await salveazaIstoricPreturiCategorie(termen);
    res.status(200).json({ message: `✅ Istoric generat pentru categoria „${termen}”` });
  } catch (err) {
    console.error('❌ Eroare la generarea pe categorie:', err);
    res.status(500).json({ error: 'Eroare server la generarea istoricului pe categorie.' });
  }
};
