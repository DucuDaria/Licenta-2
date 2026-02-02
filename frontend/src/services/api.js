import axios from 'axios';
import { db } from './firebase';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  serverTimestamp,
  onSnapshot
} from 'firebase/firestore';
import { normalizeText } from '../normalize';
const API_URL = process.env.REACT_APP_API_URL;

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const saveSearch = async (uid, searchTerm) => {
  try {
    console.log("Salvez în Firebase:", { uid, searchTerm });
    await addDoc(collection(db, "searches"), {
      uid,
      term: searchTerm,
      timestamp: serverTimestamp()
    });
  } catch (e) {
    console.error("Eroare la salvarea căutării:", e);
  }
};

export const cautaProduse = async (termen) => {
  try {
    const res = await axios.get(`${API_URL}/api/products/search?termen=${encodeURIComponent(termen)}`, {
      headers: getHeaders()
    });
    const data = res.data;
    const produseRaw = Array.isArray(data) ? data : (Array.isArray(data.produse) ? data.produse : []);

    const produse = produseRaw.map(p => ({
      id: p.ID_PRODUS ?? p.id_produs ?? p.id ?? null,
      denumire: p.DENUMIRE ?? p.denumire ?? '',
      pret: p.PRET ?? p.pret ?? null,
      link_cumparare: p.LINK_CUMPARARE ?? p.link_cumparare ?? '',
      id_magazin: p.ID_MAGAZIN ?? p.id_magazin ?? null,
      poza_url: p.POZA_URL ?? p.poza_url ?? '',
      brand: p.BRAND ?? p.brand ?? '',
      descriere: p.DESCRIERE ?? p.descriere ?? '',
      categorie: p.CATEGORIE ?? p.categorie ?? ''
    }));

    return produse;
  } catch (err) {
    console.error('Eroare la interogarea produselor:', err);
    return [];
  }
};

export const cautaProduseDupaBrandSiNume = async (brand, denumireExacta) => {
  try {
    const res = await axios.get(`${API_URL}/api/by-brand`, {
      params: { brand, termen: denumireExacta },
      headers: getHeaders()
    });
    return res.data;
  } catch (err) {
    console.error('Eroare la interogarea produselor după brand și denumire:', err);
    throw new Error('Eroare la interogarea produselor după brand și denumire');
  }
};

export const getSearchHistory = async (uid) => {
  const q = query(
    collection(db, "searches"),
    where("uid", "==", uid),
    orderBy("timestamp", "desc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};

export const getAllProduse = async (termen = null) => {
  const res = await axios.get(`${API_URL}/api/products`, {
    headers: getHeaders(),
    params: termen ? { termen } : {}  
  });
  return res.data;
};

export const listenToSearchHistory = (uid, callback) => {
  const q = query(
    collection(db, 'searches'),
    where('uid', '==', uid),
    orderBy('timestamp', 'desc')
  );

  return onSnapshot(q, snapshot => {
    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    callback(data);
  });
};

export const getRecomandariPeBazaCautarii = async (termen) => {
  const res = await axios.get(`${API_URL}/api/products/recomandari`, {
    params: { termen },
    headers: getHeaders()
  });
  return res.data;
};


export async function cautaProduseDupaTip(tip, brand) {
  if (!tip || !brand) throw new Error('Lipsesc parametri tip sau brand.');

  try {
    const res = await fetch(`${API_URL}/api/products/rezultate/tip?tip=${encodeURIComponent(tip)}&brand=${encodeURIComponent(brand)}`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Eroare la căutare după tip.');
    return await res.json();
  } catch (err) {
    console.error('Eroare în cautaProduseDupaTip:', err);
    return [];
  }
}

export const getSubtipuri = async (termen) => {
  try {
    const res = await fetch(`${API_URL}/api/products/subtipuri/${encodeURIComponent(termen)}`);
    if (!res.ok) throw new Error("Eroare la extragerea subtipurilor");
    return await res.json();
  } catch (err) {
    console.error("Eroare în getSubtipuri:", err);
    return [];
  }
};

export async function getMediaPreturi(termen) {
  try {
    const safeTerm = encodeURIComponent(termen);
    console.log('[GET MEDIA] termen:', termen, '| URL:', `${API_URL}/api/media?termen=${safeTerm}`);
    const res = await fetch(`${API_URL}/api/media?termen=${safeTerm}`, {

      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Eroare la fetch: ' + res.status);
    return await res.json();
  } catch (err) {
    console.error('Eroare la calculul mediei:', err);
    return { media: null };
  }
}




export const getBrandsBySearch = async (termen) => {
  try {
    const response = await axios.get(`${API_URL}/brands/${encodeURIComponent(termen)}`);
    return response.data;
  } catch (error) {
    console.error('Eroare în getBrandsBySearch:', error);
    return [];
  }
};

export const checkProductExists = async (termen) => {
  const termNorm = normalizeText(termen).toLowerCase();
  const cuvinte = termNorm.split(' ').filter(Boolean);

  try {
    const res = await axios.get(`${API_URL}/api/products`, {
      headers: getHeaders()
    });
    const produse = Array.isArray(res.data) ? res.data : (res.data?.produse || []);

    for (const produs of produse) {
      const text = `
        ${produs.denumire || ''}
        ${produs.brand || ''}
        ${produs.descriere || ''}
        ${produs.categorie || ''}
      `;
      const textNorm = normalizeText(text).toLowerCase();
      const match = cuvinte.every(cuv => textNorm.includes(cuv));
      if (match) return true;
    }

    return false;
  } catch (err) {
    console.error('❌ Eroare la verificarea existenței produsului:', err);
    return false;
  }
};

export const getIstoricPreturi = async (termen) => {
  try {
    const safe = encodeURIComponent(normalizeText(termen));
    const res = await fetch(`${API_URL}/api/istoric/${safe}`, {
      headers: getHeaders()
    });

    if (!res.ok) throw new Error('Istoric indisponibil');
    return await res.json(); 
  } catch (err) {
    console.error("Eroare în getIstoricPreturi:", err);
    throw err;
  }
};