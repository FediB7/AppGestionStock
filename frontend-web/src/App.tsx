
import { useEffect, useState } from 'react';
import api from './services/api';
import './App.css';

function App() {
  const [message, setMessage] = useState('Connexion en cours...');
  const [error, setError] = useState('');

  useEffect(() => {
    const testBackend = async () => {
      try {
        const response = await api.get('/');
        setMessage(response.data.message);
      } catch (err) {
        console.error('Erreur API :', err);
        setError('Impossible de contacter le backend.');
      }
    };

    testBackend();
  }, []);

  return (
    <main style={{ padding: '30px', textAlign: 'center' }}>
      <h1>Gestion Stock Auto</h1>

      <h2>Test de connexion Frontend / Backend</h2>

      <p>{message}</p>

      {error && <p style={{ color: 'red' }}>{error}</p>}
    </main>
  );
}

export default App;
