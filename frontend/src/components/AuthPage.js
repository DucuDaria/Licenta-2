import React, { useState, useEffect } from 'react';
import { auth } from '../services/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import '../styles/AuthPage.css';

function AuthPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      navigate('/home');
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, parola: password })
      });

      const data = await res.json();

      if (res.ok) {
        localStorage.setItem('token', data.token);
        // Also login with Firebase
        await signInWithEmailAndPassword(auth, email, password);
        navigate('/home');
      } else {
        alert(data.error || 'Eroare la autentificare');
      }
    } catch (error) {
      console.error(error);
      alert('Eroare la conectare');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, parola: password })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Eroare la înregistrare');
      }

      await createUserWithEmailAndPassword(auth, email, password);
      await handleLogin(e); 
    } catch (error) {
      console.error('Register error:', error);
      alert(error.message || 'Eroare la înregistrare');
    }
  };

  return (
    <div className="auth-background">
      <div className="auth-card">
        <h2>Autentificare / Înregistrare</h2>
        <form onSubmit={handleLogin} autoComplete="off" className="auth-form">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Parolă"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="buttons">
            <button type="submit">Log In</button>
            <button type="button" onClick={handleRegister}>
              Înregistrează-te
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AuthPage;
