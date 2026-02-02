import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(LineElement, CategoryScale, LinearScale, PointElement, Tooltip, Legend, Filler);

const luni = [
  "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
  "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
];

const getSearchTerms = (str) => {
  const clean = str
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\w\s]|_/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

  const keywords = clean.split(" ").filter(Boolean);
  return {
    full: clean,
    keywords
  };
};

function PriceChart({ termen, produse }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState(null);
  const [generat, setGenerat] = useState(false);

  const fetchData = async (regenereaza = false) => {
    try {
      setLoading(true);
      setEroare(null);

      const { full } = getSearchTerms(termen);

      let istorice = [];
      try {
        const res = await axios.get(`http://localhost:5000/api/istoric/medie/${encodeURIComponent(full)}`);
        istorice = res.data?.istoric || [];
      } catch {}

      const istoriceCurate = istorice.map(entry => ({
        ...entry,
        pret_mediu: entry.pret_mediu > 0 ? entry.pret_mediu : null
      }));

      if (istoriceCurate.some(e => e.pret_mediu !== null)) {
        setData(istoriceCurate);
        return;
      }

      // 2. IPC fallback pe baza mediei generale
      try {
        const mediaRes = await axios.get(`http://localhost:5000/api/media?termen=${encodeURIComponent(full)}`);
        const media = parseFloat(mediaRes.data?.media || 0);

        if (media > 0) {
          const ipc = [0.02, 0.03, 0.04, 0.05, 0.03, 0.02, 0.01, 0.06, 0.07, 0.06, 0.05, 0.06];
          let curent = media;
          const fallbackData = [];

          for (let i = 11; i >= 0; i--) {
            curent = curent / (1 + ipc[i]);
            fallbackData.unshift({
              luna: luni[i],
              pret_mediu: +curent.toFixed(2)
            });
          }

          setData(fallbackData);
          return;
        }
      } catch (err) {
        console.warn("Eroare fallback cu IPC:", err);
      }

      // 3. Generare automată dacă nu s-a făcut
      if (!generat && !regenereaza) {
        await axios.post(`http://localhost:5000/api/istoric/genereaza/${encodeURIComponent(full)}`);
        setGenerat(true);
        await fetchData(true);
        return;
      }

      throw new Error('Nu există date valide pentru grafic.');
    } catch (err) {
      setEroare('❌ Nu există date istorice și nici medie disponibilă.');
      console.error('Eroare:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (produse && produse.length > 0) {
      const entries = produse
        .filter(p => typeof p.pret === 'number' && p.pret > 0)
        .map(p => ({
          luna: p.denumire.length > 30 ? p.denumire.slice(0, 30) + '…' : p.denumire,
          pret_mediu: p.pret
        }));
      setData(entries);
      setLoading(false);
    } else if (termen) {
      fetchData();
    }
  }, [produse, termen]);

  if (loading) return <p style={{ padding: '1rem' }}>🔄 Se încarcă graficul...</p>;
  if (eroare) return <p style={{ padding: '1rem', color: 'red' }}>{eroare}</p>;
  if (!data || data.length === 0) return <p style={{ padding: '1rem' }}>⚠️ Nu există date pentru grafic.</p>;

  const preturiValide = data.map(d => d.pret_mediu).filter(v => v !== null && v !== undefined);
  if (!preturiValide.length) return <p style={{ padding: '1rem' }}>⚠️ Nu există date valide pentru grafic.</p>;

  const minPret = Math.min(...preturiValide);
  const yMin = Math.floor(minPret - 0.5);

  const chartData = {
    labels: data.map(d => d.luna),
    datasets: [
      {
        label: produse ? 'Prețuri individuale' : `Preț mediu pentru „${termen}”`,
        data: data.map(d => d.pret_mediu),
        fill: true,
        backgroundColor: 'rgba(75, 192, 192, 0.1)',
        borderColor: '#20c997',
        pointBackgroundColor: '#fff',
        pointBorderColor: '#20c997',
        pointHoverBackgroundColor: '#20c997',
        pointHoverBorderColor: '#fff',
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: context => {
            const yVal = context.parsed.y;
            return yVal !== null && yVal !== undefined
              ? `${yVal.toFixed(2)} lei`
              : 'Date indisponibile';
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: false,
        min: yMin > 0 ? yMin : 0,
        title: {
          display: true,
          text: 'Preț (lei)'
        }
      },
      x: {
        title: {
          display: true,
          text: produse ? 'Produs' : 'Luna'
        }
      }
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '2rem auto' }}>
      <Line data={chartData} options={chartOptions} />
    </div>
  );
}

export default PriceChart;
