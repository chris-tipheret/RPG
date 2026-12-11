'use client';

import React from 'react';
import {
  Feather,
  GitBranch,
  Map,
  Scroll,
  BookOpen,
  Beer,
} from 'lucide-react';

export type MainTabType = 'cena' | 'mural' | 'mesa' | 'ficha' | 'codice' | 'bar';

interface BottomNavProps {
  currentTab: MainTabType;
  onTabChange: (tab: MainTabType) => void;
  pocketUnreadCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onTabChange,
  pocketUnreadCount = 0,
}) => {
  const navItems: Array<{
    id: MainTabType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'cena', label: 'Cena', icon: Feather },
    { id: 'mural', label: 'Teia', icon: GitBranch, badge: pocketUnreadCount },
    { id: 'mesa', label: 'Mesa', icon: Map },
    { id: 'ficha', label: 'Ficha', icon: Scroll },
    { id: 'codice', label: 'Códice', icon: BookOpen },
    { id: 'bar', label: 'Bar', icon: Beer },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-obsidian-900/95 backdrop-blur-lg border-t border-obsidian-600 safe-area-bottom shadow-2xl">
      <div className="max-w-lg mx-auto grid grid-cols-6 px-1 py-1.5 sm:py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-col items-center justify-center py-1 rounded-xl transition-all ${
                isActive
                  ? 'text-gold-400 font-semibold'
                  : 'text-parchment-300/70 hover:text-parchment-200'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform ${
                    isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(200,162,83,0.5)]' : ''
                  }`}
                />
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute -top-1.5 -right-2 bg-crimson-600 text-parchment-100 text-[10px] font-bold px-1.5 py-0.2 rounded-full border border-parchment-200/50 shadow-sm animate-pulse">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] font-serif tracking-wider mt-1">
                {item.label}
              </span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-gold-500 mt-0.5 shadow-gold-glow" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
