import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useApp } from '../context/AppContext';

export const MainLayout: React.FC = () => {
  const { systemInfo } = useApp();

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Plug415</strong> — LAN-Based Campus Merchandise Marketplace (CSC 415)
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {systemInfo && <span>LAN: {systemInfo.lan_url}</span>}
            <Link to="/catalog">Catalogue</Link>
            <Link to="/admin/login">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
