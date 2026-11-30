'use client';

import React, { useState } from 'react';
import { X, StickyNote as NoteIcon } from 'lucide-react';

interface StickyNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  authorName: string;
  onSave: (text: string, color: 'yellow' | 'blue') => void;
}

export const StickyNoteModal: React.FC<StickyNoteModalProps> = ({
  isOpen,
  onClose,
  authorName,
  onSave,
}) => {
  const [text, setText] = useState('');
  const [color, setColor] = useState<'yellow' | 'blue'>('yellow');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSave(text.trim(), color);
    setText('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-obsidian-900 border border-gold-600/60 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
          <div className="flex items-center gap-2">
            <NoteIcon className="w-5 h-5 text-gold-400" />
            <h3 className="font-serif font-bold text-base text-parchment-100">
              Fixar Post-it de Teoria
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-parchment-300 mb-1 font-serif">
              Anotação Manuscrita ({authorName})
            </label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex: O carimbo na carta veio da mesma chancelaria que autorizou a partida das caravelas..."
              className="w-full bg-parchment-100 text-parchment-900 font-handwriting text-lg p-3 rounded-xl border border-gold-600/40 focus:outline-none focus:ring-2 focus:ring-gold-500 resize-none shadow-inner"
            />
          </div>

          <div>
            <label className="block text-xs text-parchment-300 mb-1.5 font-serif">
              Cor do Papel Adesivo
            </label>
            <div className="flex gap-3">
              <label
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl border cursor-pointer font-serif text-xs font-bold transition-all ${
                  color === 'yellow'
                    ? 'bg-sticky-yellow text-obsidian-950 border-gold-600 shadow-md ring-2 ring-gold-500'
                    : 'bg-obsidian-800 text-parchment-300 border-obsidian-700'
                }`}
              >
                <input
                  type="radio"
                  name="noteColor"
                  value="yellow"
                  checked={color === 'yellow'}
                  onChange={() => setColor('yellow')}
                  className="hidden"
                />
                <span>Amarelo Ocre</span>
              </label>

              <label
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl border cursor-pointer font-serif text-xs font-bold transition-all ${
                  color === 'blue'
                    ? 'bg-sticky-blue text-obsidian-950 border-sky-600 shadow-md ring-2 ring-sky-500'
                    : 'bg-obsidian-800 text-parchment-300 border-obsidian-700'
                }`}
              >
                <input
                  type="radio"
                  name="noteColor"
                  value="blue"
                  checked={color === 'blue'}
                  onChange={() => setColor('blue')}
                  className="hidden"
                />
                <span>Azul Ardósia</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300 hover:bg-obsidian-750"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!text.trim()}
              className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 shadow-gold-glow transition-all disabled:opacity-40"
            >
              Colar no Mural
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
