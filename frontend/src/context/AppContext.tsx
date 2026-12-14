import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import type { Cart, Category, SystemInfo, User } from '../types';

interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  cart: Cart;
  categories: Category[];
  systemInfo: SystemInfo | null;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshCategories: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  setCart: React.Dispatch<React.SetStateAction<Cart>>;
  logout: () => Promise<void>;
  addToCart: (productId: number, quantity?: number) => Promise<void>;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const EMPTY_CART: Cart = { items: [], item_count: 0, subtotal_kobo: 0, total_kobo: 0 };

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [categories, setCategories] = useState<Category[]>([]);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiRequest<User>('/api/auth/me');
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const c = await apiRequest<Cart>('/api/cart');
      setCart(c);
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const cats = await apiRequest<Category[]>('/api/catalog/categories');
      setCategories(cats);
    } catch {
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshCart();
    refreshCategories();
    apiRequest<SystemInfo>('/api/system/info')
      .then(setSystemInfo)
      .catch(() => setSystemInfo(null));
  }, [refreshUser, refreshCart, refreshCategories]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setCart(EMPTY_CART);
      notify('You have been logged out.', 'info');
    }
  }, [notify]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1) => {
      const updated = await apiRequest<Cart>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, quantity }),
      });
      setCart(updated);
      notify('Added to shopping cart.', 'success');
    },
    [notify]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        cart,
        categories,
        systemInfo,
        refreshUser,
        refreshCart,
        refreshCategories,
        setUser,
        setCart,
        logout,
        addToCart,
        notify,
      }}
    >
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
