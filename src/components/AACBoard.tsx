import React, { useState, useRef, useEffect } from 'react';
import {
  Volume2,
  Trash2,
  Delete,
  Copy,
  Check,
  Sparkles,
  PlusCircle,
  Mic
} from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import { AACTile, GhanaianLanguage, AACCategory, AccessibilitySettings, TTSConfig } from '../types';
import { AAC_CATEGORIES } from '../data/languages';
import { audioEngine } from '../services/audioEngine';

interface AACBoardProps {
  filteredTiles: AACTile[];
  selectedCategory: AACCategory;
  onCategoryChange: (cat: AACCategory) => void;
  sentenceTiles: AACTile[];
  onActivateTile: (tile: AACTile) => void;
  onBackspace: () => void;
  onClear: () => void;
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  accessibility: AccessibilitySettings;
  activeScanIndex: number;
  onOpenVoiceBanking: () => void;
}

export const AACBoard: React.FC<AACBoardProps> = ({
  filteredTiles,
  selectedCategory,
  onCategoryChange,
  sentenceTiles,
  onActivateTile,
  onBackspace,
  onClear,
  currentLanguage,
  ttsConfig,
  accessibility,
  activeScanIndex,
  onOpenVoiceBanking
}) => {
  const [isCopied, setIsCopied] = useState(false);
  const [dwellProgressTileId, setDwellProgressTileId] = useState<string | null>(null);
  const dwellTimerRef = useRef<number | null>(null);

  const isHighContrast = accessibility.theme === 'high-contrast-yellow';
  const isLargeText = accessibility.largeText;

  const clearDwellTimer = () => {
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    setDwellProgressTileId(null);
  };

  // Clear pending dwell timer on unmount or when dwell clicking is disabled
  useEffect(() => {
    if (!accessibility.dwellClickEnabled) {
      clearDwellTimer();
    }
    return () => {
      if (dwellTimerRef.current !== null) {
        clearTimeout(dwellTimerRef.current);
      }
    };
  }, [accessibility.dwellClickEnabled]);

  // Handle Dwell Clicking for eye-trackers & head-pointers
  const handleMouseEnter = (tile: AACTile) => {
    if (!accessibility.dwellClickEnabled) return;
    clearDwellTimer();
    setDwellProgressTileId(tile.id);

    dwellTimerRef.current = window.setTimeout(() => {
      onActivateTile(tile);
      setDwellProgressTileId(null);
      dwellTimerRef.current = null;
    }, accessibility.dwellTimeMs || 1200);
  };

  const handleMouseLeave = () => {
    clearDwellTimer();
  };

  // Speak the entire constructed sentence
  const handleSpeakSentence = () => {
    if (sentenceTiles.length === 0) return;

    // If a single custom tile with recorded audio is in the bar, play its authentic clip
    if (sentenceTiles.length === 1 && sentenceTiles[0].recordedAudioDataUrl) {
      void audioEngine.playAudioUrl(sentenceTiles[0].recordedAudioDataUrl, ttsConfig.volume);
      return;
    }

    const fullSentence = sentenceTiles
      .map(t => t.translations[currentLanguage] || t.translations['twi-asante'])
      .join(' ');
    const fullEnglish = sentenceTiles.map(t => t.english).join(' ');

    void audioEngine.speak(fullSentence, currentLanguage, ttsConfig, fullEnglish);
  };

  // Copy sentence text to clipboard safely
  const handleCopySentence = async () => {
    if (sentenceTiles.length === 0) return;
    const text = sentenceTiles
      .map(t => t.translations[currentLanguage] || t.translations['twi-asante'])
      .join(' ');

    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS / restricted clipboard contexts
      console.warn('Clipboard copy unavailable in this browser context.');
    }
  };

  // Helper color map for Fitzgerald Key borders & cards (with High-Contrast override)
  const getColorClasses = (colorKey: string) => {
    if (isHighContrast) {
      return 'border-yellow-400 bg-black text-yellow-300 hover:bg-yellow-950/60';
    }

    switch (colorKey) {
      case 'red':
        return 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100 shadow-rose-100 hover:bg-rose-100 dark:hover:bg-rose-950/70';
      case 'pink':
        return 'border-pink-400 bg-pink-50 dark:bg-pink-950/40 text-pink-950 dark:text-pink-100 shadow-pink-100 hover:bg-pink-100 dark:hover:bg-pink-950/70';
      case 'orange':
        return 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 shadow-amber-100 hover:bg-amber-100 dark:hover:bg-amber-950/70';
      case 'blue':
        return 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100 shadow-sky-100 hover:bg-sky-100 dark:hover:bg-sky-950/70';
      case 'green':
        return 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 shadow-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-950/70';
      case 'yellow':
        return 'border-yellow-500 bg-yellow-50 dark:bg-yellow-950/40 text-yellow-950 dark:text-yellow-100 shadow-yellow-100 hover:bg-yellow-100 dark:hover:bg-yellow-950/70';
      default:
        return 'border-slate-300 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100';
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Dynamic Sentence Builder Strip */}
      <div
        className={`rounded-2xl border-2 p-3 sm:p-4 shadow-sm ${
          isHighContrast
            ? 'bg-black border-yellow-400 text-yellow-300'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div
            className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${
              isHighContrast ? 'text-yellow-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Constructed Sentence Bar (Yɛnkasa Phrase Builder)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onBackspace}
              disabled={sentenceTiles.length === 0}
              className={`p-1.5 rounded-lg border disabled:opacity-40 transition ${
                isHighContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="Delete last word"
              aria-label="Delete last word"
            >
              <Delete className="w-4 h-4" />
            </button>
            <button
              onClick={onClear}
              disabled={sentenceTiles.length === 0}
              className={`p-1.5 rounded-lg border disabled:opacity-40 transition ${
                isHighContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 text-rose-500'
              }`}
              title="Clear all"
              aria-label="Clear all"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => void handleCopySentence()}
              disabled={sentenceTiles.length === 0}
              className={`p-1.5 rounded-lg border disabled:opacity-40 transition ${
                isHighContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="Copy sentence"
              aria-label="Copy sentence"
            >
              {isCopied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Sentence Tiles Display */}
        <div
          className={`min-h-[72px] flex items-center flex-wrap gap-2 p-2 rounded-xl border border-dashed ${
            isHighContrast
              ? 'bg-neutral-950 border-yellow-400'
              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700'
          }`}
        >
          {sentenceTiles.length === 0 ? (
            <div
              className={`text-sm font-medium italic flex items-center gap-2 px-2 ${
                isHighContrast ? 'text-yellow-200/80' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              <span>Select cards below to compose phrases in Ghanaian languages, or click Speak</span>
            </div>
          ) : (
            sentenceTiles.map((tile, idx) => (
              <div
                key={`${tile.id}-${idx}`}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-sm animate-fade-in ${
                  isHighContrast
                    ? 'bg-black border-yellow-400 text-yellow-300'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100'
                }`}
              >
                <StandardIcon name={tile.icon} className="w-4 h-4 shrink-0" />
                <span className={`font-bold ${isLargeText ? 'text-base sm:text-lg' : 'text-sm'}`}>
                  {tile.translations[currentLanguage] || tile.translations['twi-asante']}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Speak Full Sentence Big Button */}
        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div
            className={`font-semibold truncate ${
              isLargeText ? 'text-sm' : 'text-xs'
            } ${isHighContrast ? 'text-yellow-200' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {sentenceTiles.length > 0 && (
              <span>English meaning: &ldquo;{sentenceTiles.map(t => t.english).join(' ')}&rdquo;</span>
            )}
          </div>

          <button
            onClick={handleSpeakSentence}
            disabled={sentenceTiles.length === 0}
            className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-extrabold text-sm sm:text-base shadow-md disabled:opacity-40 transition active:scale-95 ${
              isHighContrast
                ? 'bg-yellow-400 hover:bg-yellow-300 text-black'
                : 'bg-gradient-to-r from-emerald-600 via-teal-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white'
            }`}
          >
            <Volume2 className="w-5 h-5" />
            <span>Speak Full Sentence</span>
          </button>
        </div>
      </div>

      {/* 2. Category Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {AAC_CATEGORIES.map(cat => {
          const isSelected = selectedCategory === cat.id;
          const localizedName = cat.name[currentLanguage] || cat.name['twi-asante'];

          return (
            <button
              key={cat.id}
              onClick={() => onCategoryChange(cat.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all border ${
                isLargeText ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
              } ${
                isHighContrast
                  ? isSelected
                    ? 'bg-yellow-400 text-black border-yellow-200 shadow-sm'
                    : 'bg-black text-yellow-300 border-yellow-500 hover:bg-yellow-950'
                  : isSelected
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 border-slate-900 dark:border-amber-400 shadow-sm scale-105'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{cat.englishName}</span>
              <span className="opacity-75 text-[11px] font-normal">({localizedName})</span>
            </button>
          );
        })}
      </div>

      {/* 3. Communication Grid (AAC Tiles) */}
      <div
        className={`grid gap-3 sm:gap-4 ${
          isLargeText
            ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
            : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
        }`}
      >
        {filteredTiles.map((tile, index) => {
          const isCurrentScanTarget =
            accessibility.switchScanningEnabled && activeScanIndex === index;
          const localizedPhrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];
          const phonetic = tile.phonetics?.[currentLanguage];
          const isDwellActive = dwellProgressTileId === tile.id;

          return (
            <button
              key={tile.id}
              onClick={() => onActivateTile(tile)}
              onMouseEnter={() => handleMouseEnter(tile)}
              onMouseLeave={handleMouseLeave}
              className={`relative flex flex-col items-center justify-between text-center p-3 sm:p-4 rounded-2xl border-2 transition-all duration-150 ${
                isLargeText ? 'min-h-[175px] sm:min-h-[190px]' : 'min-h-[140px] sm:min-h-[155px]'
              } cursor-pointer group shadow-sm active:scale-95 ${getColorClasses(tile.colorKey)} ${
                isCurrentScanTarget ? 'switch-highlight ring-4 ring-amber-500' : ''
              }`}
              title={`${localizedPhrase} (${tile.english})`}
            >
              {/* Dwell Progress Ring if hovering */}
              {isDwellActive && (
                <div className="absolute inset-0 rounded-2xl border-4 border-amber-500 animate-pulse bg-amber-500/10 pointer-events-none" />
              )}

              {/* Quick Code Badge, Recorded Voice Clip Badge, or Custom Tag */}
              <div className="w-full flex items-center justify-between gap-1 text-[10px] font-bold">
                {tile.quickCode ? (
                  <span
                    className={`px-1.5 py-0.5 rounded ${
                      isHighContrast
                        ? 'bg-yellow-400 text-black'
                        : 'bg-slate-200/70 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tile.quickCode}
                  </span>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1">
                  {tile.recordedAudioDataUrl && (
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded ${
                        isHighContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200'
                      }`}
                      title="Plays your recorded authentic voice clip"
                    >
                      <Mic className="w-2.5 h-2.5" />
                      <span>Voice</span>
                    </span>
                  )}
                  {tile.isCustom && (
                    <span
                      className={`px-1.5 py-0.5 rounded ${
                        isHighContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-purple-200 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                      }`}
                    >
                      Custom
                    </span>
                  )}
                </div>
              </div>

              {/* Standard Icon */}
              <div className="my-2 group-hover:scale-110 transition-transform flex items-center justify-center">
                <StandardIcon
                  name={tile.icon}
                  className={`${
                    isLargeText ? 'w-10 h-10 sm:w-12 sm:h-12' : 'w-8 h-8 sm:w-10 sm:h-10'
                  } ${isHighContrast ? 'text-yellow-300' : 'text-slate-800 dark:text-slate-100'}`}
                />
              </div>

              {/* Local Ghanaian Translation */}
              <div className="w-full">
                <div
                  className={`font-extrabold leading-snug line-clamp-2 ${
                    isLargeText ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
                  }`}
                >
                  {localizedPhrase}
                </div>

                {/* English Meaning */}
                <div
                  className={`opacity-80 font-medium line-clamp-1 mt-0.5 ${
                    isLargeText ? 'text-xs sm:text-sm' : 'text-[11px]'
                  }`}
                >
                  {tile.english}
                </div>

                {/* Phonetics if present */}
                {phonetic && (
                  <div
                    className={`font-mono italic line-clamp-1 mt-0.5 ${
                      isLargeText ? 'text-xs' : 'text-[10px]'
                    } ${isHighContrast ? 'text-yellow-200' : 'text-amber-700 dark:text-amber-300'}`}
                  >
                    /{phonetic}/
                  </div>
                )}
              </div>

              {/* Subtle speaker indicator on hover */}
              <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Volume2 className="w-3.5 h-3.5 opacity-70" />
              </div>
            </button>
          );
        })}

        {/* Add Custom Tile Quick Button */}
        <button
          onClick={onOpenVoiceBanking}
          className={`flex flex-col items-center justify-center text-center p-4 rounded-2xl border-2 border-dashed transition ${
            isLargeText ? 'min-h-[175px] sm:min-h-[190px]' : 'min-h-[140px] sm:min-h-[155px]'
          } ${
            isHighContrast
              ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-950/60'
              : 'border-slate-300 dark:border-slate-700 hover:border-purple-500 hover:bg-purple-50 dark:hover:bg-purple-950/20 text-slate-500 hover:text-purple-600'
          }`}
        >
          <PlusCircle className="w-8 h-8 mb-2" />
          <span className={`font-bold ${isLargeText ? 'text-base' : 'text-xs sm:text-sm'}`}>
            Add Custom Word
          </span>
          <span className="text-[11px] opacity-75 mt-0.5">Record or Type</span>
        </button>
      </div>
    </div>
  );
};
