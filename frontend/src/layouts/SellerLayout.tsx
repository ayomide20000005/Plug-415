import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  PlusCircle,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SellerLayout: React.FC = () => {
  const { user } = useApp();

  return (
    <div className="container">
      <div className="dashboard-layout">
        <aside className="sidebar">
          <div className="sidebar-title">
            {user?.seller_profile?.store_name || 'Seller Studio'}
          </div>
          <NavLink to="/seller" end className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={16} /> Dashboard
          </NavLink>
          <NavLink to="/seller/products" end className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Package size={16} /> My Products
          </NavLink>
          <NavLink to="/seller/products/new" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <PlusCircle size={16} /> Add Product
          </NavLink>
          <NavLink to="/seller/orders" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <ClipboardList size={16} /> Store Orders
          </NavLink>
          <NavLink to="/seller/sales" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <TrendingUp size={16} /> Sales History
          </NavLink>
          <NavLink to="/seller/wallet" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Wallet size={16} /> Seller Wallet
          </NavLink>
          <NavLink to="/seller/store" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Store size={16} /> Store Profile
          </NavLink>
        </aside>
        <section>
          <Outlet />
        </section>
      </div>
    </div>
  );
};
