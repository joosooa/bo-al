import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type UserRole = 'OWNER' | 'WORKER' | null;

interface UserRoleContextType {
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  isRoleSelected: boolean;
  clearRole: () => void;
}

const UserRoleContext = createContext<UserRoleContextType | undefined>(undefined);

const ROLE_STORAGE_KEY = 'boal_user_role';

interface UserRoleProviderProps {
  children: ReactNode;
}

export function UserRoleProvider({ children }: UserRoleProviderProps) {
  const [userRole, setUserRoleState] = useState<UserRole>(() => {
    // Initialize from localStorage on mount
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(ROLE_STORAGE_KEY);
      if (stored === 'OWNER' || stored === 'WORKER') {
        return stored;
      }
    }
    return null;
  });

  const setUserRole = (role: UserRole) => {
    setUserRoleState(role);
    if (role) {
      localStorage.setItem(ROLE_STORAGE_KEY, role);
    } else {
      localStorage.removeItem(ROLE_STORAGE_KEY);
    }
  };

  const clearRole = () => {
    setUserRoleState(null);
    localStorage.removeItem(ROLE_STORAGE_KEY);
  };

  const isRoleSelected = userRole !== null;

  return (
    <UserRoleContext.Provider value={{ userRole, setUserRole, isRoleSelected, clearRole }}>
      {children}
    </UserRoleContext.Provider>
  );
}

export function useUserRole() {
  const context = useContext(UserRoleContext);
  if (context === undefined) {
    throw new Error('useUserRole must be used within a UserRoleProvider');
  }
  return context;
}
