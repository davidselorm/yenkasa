import React from 'react';
import { motion } from 'framer-motion';
import {
  LayoutGrid,
  AudioWaveform,
  Volume2,
  MessagesSquare,
  Bookmark
} from 'lucide-react';
import { AccessibilitySettings, WorkspaceView } from '../types';

interface NavigationDockProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  theme: AccessibilitySettings['theme'];
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'board', label: 'Board', icon: LayoutGrid },
  { id: 'clarify', label: 'Clarify', icon: AudioWaveform },
  { id: 'speak', label: 'Speak', icon: Volume2 },
  { id: 'bridge', label: 'Bridge', icon: MessagesSquare },
  { id: 'voices', label: 'Voices', icon: Bookmark }
];

export const NavigationDock: React.FC<NavigationDockProps> = ({
  activeView,
  onChangeView,
  theme
}) => {
  const isYellow = theme === 'high-contrast-yellow';

  return (
    <div className="fixed bottom-4 sm:bottom-6 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <nav
        aria-label="Primary studio navigation"
        className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-full border shadow-dock backdrop-blur-2xl transition-colors ${
          isYellow
            ? 'bg-black border-2 border-yellow-400'
            : 'bg-white/85 dark:bg-[#181917]/90 border-stone-200/90 dark:border-white/[0.1]'
        }`}
      >
        {NAV_ITEMS.map(item => {
          const isActive = activeView === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              onClick={() => onChangeView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center gap-2 px-3.5 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors select-none ${
                isActive
                  ? isYellow
                    ? 'text-black'
                    : 'text-[#FAF8F4] dark:text-[#141210]'
                  : isYellow
                  ? 'text-yellow-300 hover:text-yellow-100'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="dockActivePill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className={`absolute inset-0 rounded-full -z-10 ${
                    isYellow
                      ? 'bg-yellow-400'
                      : 'bg-[#171512] dark:bg-[#FAF8F4] shadow-md'
                  }`}
                />
              )}
              <Icon className="w-4 h-4 shrink-0" />
              <span className={isActive ? 'inline' : 'hidden sm:inline'}>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
