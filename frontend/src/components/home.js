import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../services/firebase';
import { saveSearch, checkProductExists } from '../services/api';
import '../styles/Home.css';

function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const uid = auth.currentUser?.uid;
    if (uid) {
      await saveSearch(uid, searchQuery);
    }

    const exista = await checkProductExists(searchQuery);
    if (!exista) {
      navigate('/not-found');
      return;
    }

    navigate(`/alege?termen=${encodeURIComponent(searchQuery)}`);
  };

  return (
    <div className="home-container">
      <div className="top-banner fade-in">
        <h1>Bun venit în aplicația de comparare a prețurilor</h1>
      </div>

      <div className="home-content fade-in fade-in-delay">
        <div className="search-box">
          <p className="search-label">Vă rugăm să introduceți produsul dorit</p>
          <form onSubmit={handleSearch} className="search-form">
            <input
              type="text"
              placeholder="Ex: lapte, cafea, unt..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit">Caută</button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Home;
