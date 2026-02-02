import React, { useEffect, useState } from 'react';
import { getSearchHistory } from '../services/api';
import { auth } from '../services/firebase';
import '../styles/HistoryPage.css';

function HistoryPage() {
  const [cautari, setCautari] = useState([]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(user => {
      if (!user) return;
      getSearchHistory(user.uid)
        .then(data => setCautari(data))
        .catch(err => console.error("Eroare la citire istoric:", err));
    });

    return () => unsubscribe(); 
  }, []);

  return (
    <div className="history-container">
      <h2>Istoric Căutări</h2>
      {cautari.length === 0 ? (
        <p>Se încarcă...</p>
      ) : (
        <ul>
          {cautari.map((item, index) => (
            <li key={index}>
              {item.term} — {new Date(item.timestamp?.toDate()).toLocaleString()}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default HistoryPage;
