const { getMediaPretPeTermen, cautaDenumiriApropiate } = require('../services/oracleService');

const canonical = str =>
  str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') 
    .replace(/[%.,/()+\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

exports.getMediaPreturi = async (req, res) => {
  const termenRaw = req.query.termen;

  if (!termenRaw || typeof termenRaw !== 'string' || !termenRaw.trim()) {
    return res.status(400).json({ error: 'Termen lipsă sau invalid' });
  }

  try {
    const termenCanon = canonical(termenRaw);
    if (!termenCanon) {
      return res.status(400).json({ error: 'Termen invalid după normalizare' });
    }

    let media = await getMediaPretPeTermen(termenCanon);

    if (!media || media === 0) {
      const candidati = await cautaDenumiriApropiate(termenCanon);
      for (const den of candidati) {
        media = await getMediaPretPeTermen(den.toLowerCase());
        if (media && media !== 0) break;
      }
    }

    if (!media || media === 0) {
      return res.status(404).json({ error: `Fără media preț pentru „${termenRaw}”` });
    }

    res.json({ media });

  } catch (err) {
    console.error('❌ Eroare în getMediaPreturi:', err);
    res.status(500).json({ error: 'Eroare server la calculul mediei' });
  }
};
