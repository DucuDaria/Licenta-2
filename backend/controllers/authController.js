const { getConnection } = require('../services/oracleService');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const oracledb = require('oracledb');

// Înregistrare utilizator
exports.registerUser = async (req, res) => {
  const { email, parola } = req.body;

  if (!email || !parola) {
    return res.status(400).json({ error: "Email și parolă sunt obligatorii" });
  }

  let conn;
  try {
    conn = await getConnection();

    const check = await conn.execute(
      `SELECT 1 FROM utilizatori WHERE LOWER(email) = :email`,
      { email: email.toLowerCase() },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    if (check.rows.length > 0) {
      return res.status(409).json({ error: "Utilizatorul există deja" });
    }

    const hashedPassword = await bcrypt.hash(parola, 10);

    await conn.execute(
      `INSERT INTO utilizatori (email, parola, data_creare)
       VALUES (:email, :parola, SYSDATE)`,
      { email: email.toLowerCase(), parola: hashedPassword },
      { autoCommit: true }
    );

    res.status(201).json({ message: "Înregistrare reușită" });

  } catch (e) {
    console.error("Eroare la înregistrare:", e);
    res.status(500).json({ error: "Eroare la înregistrare" });
  } finally {
    if (conn) await conn.close();
  }
};

// Autentificare utilizator
exports.loginUser = async (req, res) => {
  const { email, parola } = req.body;

  if (!email || !parola) {
    return res.status(400).json({ error: "Email și parolă sunt necesare" });
  }

  let conn;
  try {
    conn = await getConnection();

    const result = await conn.execute(
      `SELECT email, parola FROM utilizatori WHERE LOWER(email) = :email`,
      { email: email.toLowerCase() },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Email sau parolă incorecte" });
    }

    const user = result.rows[0];
    const hashedPassword = user.PAROLA;

    const match = await bcrypt.compare(parola, hashedPassword);
    if (!match) {
      return res.status(401).json({ error: "Email sau parolă incorecte" });
    }

    const token = jwt.sign(
      { email: user.EMAIL },
      process.env.JWT_SECRET || 'secrettoken',
      { expiresIn: '30m' }
    );

    res.status(200).json({
      message: "Autentificare reușită",
      token,
      email: user.EMAIL
    });

  } catch (err) {
    console.error("Eroare la autentificare:", err);
    res.status(500).json({ error: "Eroare server" });
  } finally {
    if (conn) await conn.close();
  }
};
