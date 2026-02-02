import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { auth } from './services/firebase';
import AccountPage from './components/AccountPage';
import HistoryPage from './components/HistoryPage';
import AuthPage from './components/AuthPage';
import Home from './components/home';
import ProductsPage from './components/ProductsPage';
import Sidebar from './components/Sidebar';
import Rezultate from './components/rezultate';
import FavoritesPage from './components/FavoritesPage';
import MapPage from './components/MapPage';
import ChoicePage from './components/ChoicePage';
import SpecificBrand from './components/SpecificBrand';
import NotFoundSearch from './components/NotFoundSearch'; 
import './styles/app.css';
import './styles/AuthPage.css';

const ProtectedRoute = ({ user, children }) => {
  const token = localStorage.getItem('token');
  if (!user || !token) {
    return <Navigate to="/auth" replace />;
  }
  return children;
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        setUser(currentUser);
      } else {
        setUser(null);
        localStorage.removeItem('token');
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    await auth.signOut();
    localStorage.removeItem('token');
    navigate('/auth');
  };

  const isAuthPage = location.pathname === '/auth';

  if (loading) {
    return <div>Se încarcă...</div>;
  }

  return (
    <div className={isAuthPage ? 'auth-background' : 'app-container'}>
      {user && !isAuthPage && (
        <Sidebar
          isExpanded={isExpanded}
          setIsExpanded={setIsExpanded}
          handleLogout={handleLogout}
        />
      )}

      <div className="content-container">
        <Routes>
          <Route path="/" element={<Navigate to="/auth" replace />} />
          <Route path="/auth" element={<AuthPage />} />

          <Route path="/alege" element={<ProtectedRoute user={user}><ChoicePage /></ProtectedRoute>} />
          <Route path="/brand/:brand" element={<ProtectedRoute user={user}><SpecificBrand /></ProtectedRoute>} />
          <Route path="/home" element={<ProtectedRoute user={user}><Home /></ProtectedRoute>} />
          <Route path="/produse" element={<ProtectedRoute user={user}><ProductsPage /></ProtectedRoute>} />
          <Route path="/history" element={<ProtectedRoute user={user}><HistoryPage /></ProtectedRoute>} />
          <Route path="/account" element={<ProtectedRoute user={user}><AccountPage /></ProtectedRoute>} />
          <Route path="/rezultate" element={<ProtectedRoute user={user}><Rezultate /></ProtectedRoute>} />
          <Route path="/mapa" element={<ProtectedRoute user={user}><MapPage /></ProtectedRoute>} />
          <Route path="/favorites" element={<ProtectedRoute user={user}><FavoritesPage /></ProtectedRoute>} />
          <Route path="/not-found" element={<NotFoundSearch />} /> {/* ✅ ruta adăugată */}
        </Routes>
      </div>
    </div>
  );
}

export default App;
