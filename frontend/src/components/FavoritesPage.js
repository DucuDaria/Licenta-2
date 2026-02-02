import React, { useEffect, useState } from 'react';
import { auth, db } from '../services/firebase';
import { collection, getDocs } from 'firebase/firestore';
import '../styles/Favorites.css'; 

function FavoritesPage() {
  const [produseFavorite, setProduseFavorite] = useState([]);
  const [loading, setLoading] = useState(true);

  const magazineMap = {
    1: "Lidl",
    2: "Carrefour",
    3: "Mega Image",
   
  };

  useEffect(() => {
    const fetchFavorites = async () => {
      const user = auth.currentUser;
      if (!user) {
        alert("Trebuie să fii autentificat!");
        setLoading(false);
        return;
      }

      try {
        const favsSnapshot = await getDocs(collection(db, "favorites", user.uid, "produse"));
        const favs = favsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setProduseFavorite(favs);
      } catch (error) {
        console.error("Eroare la încărcarea favoritelor:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchFavorites();
  }, []);

  if (loading) return <div style={{ padding: '2rem' }}>Se încarcă favoritele...</div>;

  return (
    <div className="rezultate-container">
      <h2>Favoritele mele</h2>
      {produseFavorite.length === 0 ? (
        <p>Nu ai produse favorite.</p>
      ) : (
        <ul className="produse-lista">
          {produseFavorite.map((produs) => (
            <li key={produs.id} className="produs-card">
              <strong>{produs.denumire}</strong> – {produs.pret} lei<br />
              <a href={produs.link_cumparare} target="_blank" rel="noopener noreferrer" style={{ wordBreak: 'break-word', maxWidth: '100%', display: 'inline-block' }}>
                Cumpără
              </a><br />
              Magazin: {magazineMap[produs.id_magazin] ?? produs.id_magazin ?? 'necunoscut'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FavoritesPage;
