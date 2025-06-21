import React, { useEffect, useState } from 'react';
import { GoogleMap, Marker, LoadScript } from '@react-google-maps/api';
import axios from 'axios';

const containerStyle = {
  width: '100%',
  height: '500px'
};

function MapPage() {
  const [currentPosition, setCurrentPosition] = useState(null);
  const [complementare, setComplementare] = useState([]);

  // Obține locația curentă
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
  }, []);

  // Încarcă produse complementare simplu din baza de date
  useEffect(() => {
    const fetchComplementare = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/favorites/complementare-simple`);
        setComplementare(res.data);
      } catch (err) {
        console.error("Eroare la încărcarea produselor complementare:", err);
      }
    };

    fetchComplementare();
  }, []);

  return (
    <div style={{ padding: '2rem' }}>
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

      <div style={{ marginTop: '3rem' }}>
        <h3>Recomandări de produse complementare</h3>
        {complementare.length === 0 ? (
          <p>Nu există recomandări momentan.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {complementare.map((produs) => (
              <li
                key={produs.ID}
                style={{
                  marginBottom: '1rem',
                  padding: '0.5rem',
                  borderBottom: '1px solid #ccc'
                }}
              >
                <strong>{produs.DENUMIRE}</strong> – {produs.PRET} lei <br />
                <em>Categorie:</em> {produs.CATEGORIE}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default MapPage;
