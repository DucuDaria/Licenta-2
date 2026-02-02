import React, { useEffect, useState } from 'react';
import { GoogleMap, Marker, LoadScript } from '@react-google-maps/api';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import '../styles/MapPage.css';

const containerStyle = {
  width: '100%',
  height: '500px'
};

const MAGAZINE = {
  1: "Lidl",
  2: "Carrefour",
  3: "Mega Image",
  4: "Auchan",
  5: "Profi",
  6: "Selgros",
  7: "Metro"
};

function MapPage() {
  const [currentPosition, setCurrentPosition] = useState(null);
  const [recomandari, setRecomandari] = useState([]);
  const [magazinNume, setMagazinNume] = useState('');
  const location = useLocation();

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentPosition({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error("Eroare la obținerea locației:", error);
        }
      );
    } else {
      alert("Geolocația nu este suportată de browser.");
    }

    const queryParams = new URLSearchParams(location.search);
    const idMagazin = queryParams.get('id');
    const termenOriginal = queryParams.get('termen') || queryParams.get('denumire');

    if (!idMagazin || !termenOriginal) {
      console.warn("⚠️ Lipsesc parametrii necesari din URL.");
      return;
    }

    const nume = MAGAZINE[idMagazin];
    setMagazinNume(nume || `Magazin #${idMagazin}`);

    const fetchRecomandari = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/recomandari/recomandari', {
          params: {
            id: idMagazin,
            termen: termenOriginal
          }
        });
        setRecomandari(res.data);
      } catch (err) {
        console.error("❌ Eroare la încărcarea recomandărilor:", err);
      }
    };

    fetchRecomandari();
  }, [location.search]);

  return (
    <div className="map-page-container">
      <h2>Harta locației tale</h2>

      <LoadScript googleMapsApiKey="AIzaSyBhRRb9P-o1mCLXV-OBfufhY4rkXwoYNR8">
        {currentPosition ? (
          <GoogleMap
            mapContainerStyle={containerStyle}
            center={currentPosition}
            zoom={14}
          >
            <Marker position={currentPosition} />
          </GoogleMap>
        ) : (
          <p>Se obține locația...</p>
        )}
      </LoadScript>

      <div className="recomandari-section">
        <h3>Recomandări din {magazinNume}</h3>
        {recomandari.length === 0 ? (
          <p>Nu există recomandări momentan.</p>
        ) : (
          <ul className="recomandari-list">
            {recomandari.map((produs) => (
              <li key={produs.id} className="recomandare-item">
                <strong>{produs.denumire}</strong> – {produs.pret} lei<br />
                <em>Magazin:</em> {magazinNume}<br />
                <a href={produs.link_cumparare} target="_blank" rel="noopener noreferrer">Cumpără</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default MapPage;
