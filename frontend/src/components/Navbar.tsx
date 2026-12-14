import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  Shield,
  ShoppingCart,
  Store,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../services/api';

export const Navbar: React.FC = () => {
  const { user, cart, logout } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark">P4</span>
          <span>Plug415</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/catalog" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Catalogue
          </NavLink>
          {user && (
            <NavLink to="/orders" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Orders
            </NavLink>
          )}
          {user && (user.role === 'seller' || user.seller_profile) && (
            <NavLink to="/seller" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Seller Studio
            </NavLink>
          )}
          {user && user.role === 'shopper' && !user.seller_profile && (
            <NavLink to="/seller/activate" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Become a Seller
            </NavLink>
          )}
          {user && user.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {user && (
            <Link to="/wallet" className="wallet-pill" title="Virtual Wallet Balance">
              <Wallet size={15} />
              <span>{formatNaira(user.wallet_balance_kobo)}</span>
            </Link>
          )}

          <Link to="/cart" className="cart-btn" aria-label="Shopping cart">
            <ShoppingCart size={18} />
            {cart.item_count > 0 && <span className="cart-badge">{cart.item_count}</span>}
          </Link>

          {user ? (
            <>
              <Link to="/profile" className="btn btn-secondary btn-sm" title="My Profile">
                <UserIcon size={15} />
                <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.full_name.split(' ')[0]}
                </span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
                title="Log out"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Log In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Sign Up
              </Link>
            </>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-drawer">
          <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/catalog" className="nav-link" onClick={() => setMenuOpen(false)}>Catalogue</Link>
          <Link to="/cart" className="nav-link" onClick={() => setMenuOpen(false)}>
            Cart ({cart.item_count})
          </Link>
          {user && (
            <>
              <Link to="/orders" className="nav-link" onClick={() => setMenuOpen(false)}>My Orders</Link>
              <Link to="/wallet" className="nav-link" onClick={() => setMenuOpen(false)}>
                Wallet ({formatNaira(user.wallet_balance_kobo)})
              </Link>
              <Link to="/profile" className="nav-link" onClick={() => setMenuOpen(false)}>Profile</Link>
              {user.role === 'seller' || user.seller_profile ? (
                <Link to="/seller" className="nav-link" onClick={() => setMenuOpen(false)}>
                  <Store size={14} style={{ display: 'inline', marginRight: 6 }} />
                  Seller Studio
                </Link>
              ) : (
                <Link to="/seller/activate" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Become a Seller
                </Link>
              )}
              {user.role === 'admin' && (
                <Link to="/admin" className="nav-link" onClick={() => setMenuOpen(false)}>
                  <Shield size={14} style={{ display: 'inline', marginRight: 6 }} />
                  Admin Console
                </Link>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Log Out
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
};
