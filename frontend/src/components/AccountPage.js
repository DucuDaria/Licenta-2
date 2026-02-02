import React, { useEffect, useState } from 'react';
import { auth, db } from '../services/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, ResponsiveContainer
} from 'recharts';

import '../styles/AccountPage.css';



function AccountPage() {
  const user = auth.currentUser;
  const [creationTime, setCreationTime] = useState(null);
  const [topSearches, setTopSearches] = useState([]);
  const [dailyActivity, setDailyActivity] = useState([]);
  const [searchCount, setSearchCount] = useState(0);
  const [lastActivity, setLastActivity] = useState(null);

  useEffect(() => {
    if (user) {
      setCreationTime(user.metadata.creationTime);
      fetchSearchData();
    }
  }, [user]);

  const fetchSearchData = async () => {
    const q = query(collection(db, 'searches'), where('uid', '==', user.uid));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return;

    const counts = {};
    const daily = {};
    let maxDate = null;

    snapshot.forEach(doc => {
      const data = doc.data();
      const term = data.term;
      const date = data.timestamp.toDate();
      const dayStr = date.toISOString().split('T')[0];

      if (term) {
        counts[term] = (counts[term] || 0) + 1;
      }

      daily[dayStr] = (daily[dayStr] || 0) + 1;

      if (!maxDate || date > maxDate) {
        maxDate = date;
      }
    });

    const sortedTerms = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([term, count]) => ({ term, count }));

    const activityData = Object.entries(daily)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    setTopSearches(sortedTerms);
    setDailyActivity(activityData);
    setSearchCount(snapshot.size);
    setLastActivity(maxDate);
  };

const getBadge = () => {
  if (searchCount >= 20) return { label: 'Super Activ', color: 'green', reason: `Ai făcut ${searchCount} căutări!` };
  if (searchCount >= 10) return { label: 'Activ', color: 'orange', reason: `Ai făcut ${searchCount} căutări.` };
  return { label: 'Începător', color: 'gray', reason: `Ai sub 10 căutări.` };
};


  if (!user) {
    return <div className="account-container">Nu ești autentificat.</div>;
  }

  const badge = getBadge();

  return (
    <div className="account-container">
      <h2>Detalii cont</h2>
      <p><strong>Email:</strong> {user.email}</p>
      <p><strong>User ID:</strong> {user.uid}</p>
      {creationTime && (
        <p><strong>Creat la:</strong> {new Date(creationTime).toLocaleDateString()}</p>
      )}
      {lastActivity && (
        <p><strong>Ultima activitate:</strong> {lastActivity.toLocaleDateString()}</p>
      )}
      <div className={`badge-box badge-${badge.color}`}>
  <div className="badge-label">{badge.label}</div>
  <div className="badge-reason">{badge.reason}</div>
</div>


      {topSearches.length > 0 && (
        <div className="section">
          <h3>Top 3 termeni căutați</h3>
          <ul className="top-list">
            {topSearches.map((item, index) => (
              <li key={index}>
                <span className="term">{item.term}</span>
                <span className="count">x{item.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dailyActivity.length > 0 && (
        <div className="section">
          <h3>Activitate pe zile</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyActivity}>
                <CartesianGrid stroke="#e5e7eb" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

export default AccountPage;
