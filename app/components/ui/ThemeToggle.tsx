
import React from 'react';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle({ theme, toggleTheme }: { theme: 'dark' | 'light', toggleTheme: () => void }) {
    return (
        <button onClick={toggleTheme} className="p-2 rounded-full bg-secondary/80 text-secondary-foreground hover:bg-secondary backdrop-blur-md border border-border">
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
    );
}
