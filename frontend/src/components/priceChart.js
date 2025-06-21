import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

function PriceChart() {
  const [produse, setProduse] = useState([]);
  const [produsSelectat, setProdusSelectat] = useState(null);
  const [dateGrafic, setDateGrafic] = useState([]);

  useEffect(() => {
    axios.get('http://localhost:5000/api/products/lista-cu-mediile')
      .then(res => setProduse(res.data))
      .catch(err => console.error('Eroare produse:', err));
  }, []);

  useEffect(() => {
    if (!produsSelectat) return;
    axios.get(`http://localhost:5000/api/products/grafic/${produsSelectat}`)
      .then(res => setDateGrafic(res.data))
      .catch(err => console.error('Eroare grafic:', err));
  }, [produsSelectat]);

  return (
    <div style={{ padding: '2rem' }}>
      <h2>Grafic preț mediu lunar</h2>

      <select onChange={(e) => setProdusSelectat(e.target.value)} value={produsSelectat || ''}>
        <option value="">Selectează produs</option>
        {produse.map(p => (
          <option key={p.ID} value={p.ID}>{p.DENUMIRE}</option>
        ))}
      </select>

      {dateGrafic.length > 0 && (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={dateGrafic}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="LUNA" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="PRET_MEDIU" stroke="#8884d8" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export default PriceChart;
