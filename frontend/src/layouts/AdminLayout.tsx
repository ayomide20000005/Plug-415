import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  Package,
  Store,
  Users,
  Wallet,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  return (
    <div className="container">
      <div className="dashboard-layout">
        <aside className="sidebar">
          <div className="sidebar-title">Platform Admin</div>
          <NavLink to="/admin" end className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={16} /> Dashboard
          </NavLink>
          <NavLink to="/admin/products" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Package size={16} /> Products &amp; Inventory
          </NavLink>
          <NavLink to="/admin/categories" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FolderTree size={16} /> Categories
          </NavLink>
          <NavLink to="/admin/orders" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <ClipboardList size={16} /> All Orders
          </NavLink>
          <NavLink to="/admin/users" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Users size={16} /> Users
          </NavLink>
          <NavLink to="/admin/sellers" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Store size={16} /> Student Sellers
          </NavLink>
          <NavLink to="/admin/finance" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Wallet size={16} /> Wallets &amp; Ledger
          </NavLink>
          <NavLink to="/admin/logs" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <Activity size={16} /> Activity Logs
          </NavLink>
        </aside>
        <section>
          <Outlet />
        </section>
      </div>
    </div>
  );
};
