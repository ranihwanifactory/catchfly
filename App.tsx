
import React, { useState, useEffect } from 'react';
import { auth, onAuthStateChanged } from './firebase';
import Login from './components/Login';
import Lobby from './components/Lobby';
import GameRoom from './components/GameRoom';
import { UserState } from './types';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';

const App: React.FC = () => {
  const [user, setUser] = useState<UserState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || '익명의 친구',
          photoURL: firebaseUser.photoURL || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${firebaseUser.uid}`
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-green-50">
        <div className="flex flex-col items-center animate-bounce">
          <div className="bg-white p-6 rounded-full shadow-2xl border-4 border-green-400">
            <span className="text-6xl">🪰</span>
          </div>
          <p className="mt-6 text-green-700 font-bold text-2xl text-center">파리 세상으로 가는 중...</p>
        </div>
      </div>
    );
  }

  return (
    <HashRouter>
      <div className="min-h-screen bg-green-50 select-none">
        <Routes>
          <Route path="/" element={!user ? <Login /> : <Navigate to="/lobby" />} />
          <Route path="/lobby" element={user ? <Lobby user={user} /> : <Navigate to="/" />} />
          <Route path="/room/:roomId" element={user ? <GameRoom user={user} /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </HashRouter>
  );
};

export default App;
