import React from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/NotFound.css';

function NotFoundSearch() {
  const navigate = useNavigate();

  return (
    <div className="not-found-container">
      <h2>Produsul căutat nu a fost găsit.</h2>
      <button onClick={() => navigate('/')}>Căutați un alt produs?</button>
    </div>
  );
}

export default NotFoundSearch;
