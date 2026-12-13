import { AACCategory, AACTile, CustomVoiceBankCard, GhanaianLanguage } from '../types';

const STORAGE_KEY_VOICEBANK = 'yenkasa_voicebank_cards_v1';

const VALID_CATEGORIES = new Set<AACCategory>([
  'greetings',
  'food',
  'health',
  'needs',
  'transit',
  'market',
  'family',
  'emergency'
]);

const DEFAULT_CARDS: CustomVoiceBankCard[] = [
  {
    id: 'custom-bank-name',
    icon: 'star',
    category: 'greetings',
    english: 'My name is Kofi Selorm',
    translations: {
      'twi-asante': 'Me din de Kofi Selorm',
      'twi-akuapem': 'Me din de Kofi Selorm',
      'fante': 'Me dzin dze Kofi Selorm',
      'ga': 'Migbɛi ji Kofi Selorm',
      'ewe': 'Nye ŋkɔe nye Kofi Selorm',
      'dagbani': 'N-yuli n-nyɛ Kofi Selorm'
    },
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'custom-bank-momo-pin',
    icon: 'lock',
    category: 'market',
    english: 'Please confirm the MoMo transaction on my phone',
    translations: {
      'twi-asante': 'Mepaakyɛw yɛ confirm wɔ me fon no so',
      'twi-akuapem': 'Mepa wo kyɛw yɛ confirm wɔ me fon no so',
      'fante': 'Mepawkyɛw yɛ confirm wɔ me fon no do',
      'ga': 'Ofaine feemɔ confirm yɛ mifone nɔ',
      'ewe': 'Meɖekuku confirm le nye ka la dzi',
      'dagbani': 'M-bɔri mi, niŋmi confirm n-fɔn maa zuɣu'
    },
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

export interface AddCardResult {
  card: CustomVoiceBankCard;
  storageWarning?: string;
}

export interface ImportBackupResult {
  success: boolean;
  count: number;
  error?: string;
}

class VoiceBankingService {
  private cards: CustomVoiceBankCard[] = [];

  constructor() {
    this.loadCards();
  }

  private loadCards(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_VOICEBANK);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.cards = parsed;
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load custom voicebank cards', e);
    }

    this.cards = [...DEFAULT_CARDS];
  }

  public getCards(): CustomVoiceBankCard[] {
    return [...this.cards];
  }

  public getAsAACTiles(): AACTile[] {
    return this.cards.map(c => ({
      id: c.id,
      icon: c.icon,
      category: c.category,
      colorKey: c.category === 'emergency' ? 'red' : 'pink',
      translations: c.translations,
      english: c.english,
      isCustom: true,
      recordedAudioDataUrl: c.recordedAudioDataUrl
    }));
  }

  public addCard(
    english: string,
    translations: Record<GhanaianLanguage, string>,
    icon: string,
    audioDataUrl?: string,
    category: AACCategory = 'needs'
  ): AddCardResult {
    const safeCategory = VALID_CATEGORIES.has(category) ? category : 'needs';
    const newCard: CustomVoiceBankCard = {
      id: `custom-${Date.now()}`,
      icon: icon || 'message-square',
      category: safeCategory,
      english: english.trim(),
      translations,
      recordedAudioDataUrl: audioDataUrl,
      createdAt: new Date().toISOString()
    };

    this.cards.unshift(newCard);
    const savedOk = this.save();

    if (!savedOk && audioDataUrl) {
      // Retry persisting without heavy inline audio if localStorage quota was exceeded
      const slimCards = this.cards.map(card =>
        card.id === newCard.id ? { ...card, recordedAudioDataUrl: undefined } : card
      );
      try {
        localStorage.setItem(STORAGE_KEY_VOICEBANK, JSON.stringify(slimCards));
      } catch {
        // Ignore secondary failure
      }
      return {
        card: newCard,
        storageWarning:
          'Card added for this session, but browser storage is full so the audio clip could not be saved permanently. Export a JSON backup or delete older clips.'
      };
    }

    return { card: newCard };
  }

  public deleteCard(id: string): void {
    this.cards = this.cards.filter(c => c.id !== id);
    this.save();
  }

  private save(): boolean {
    try {
      localStorage.setItem(STORAGE_KEY_VOICEBANK, JSON.stringify(this.cards));
      return true;
    } catch (e) {
      console.error('Failed to save custom voicebank cards', e);
      return false;
    }
  }

  public exportBackup(): string {
    return JSON.stringify(this.cards, null, 2);
  }

  public importBackup(jsonString: string): ImportBackupResult {
    try {
      const parsed = JSON.parse(jsonString);
      if (!Array.isArray(parsed)) {
        return { success: false, count: 0, error: 'Backup file must contain a JSON array of cards.' };
      }

      const validated: CustomVoiceBankCard[] = [];
      for (const item of parsed) {
        if (
          !item ||
          typeof item !== 'object' ||
          typeof item.english !== 'string' ||
          !item.translations ||
          typeof item.translations !== 'object'
        ) {
          continue;
        }

        const fallbackPhrase =
          item.translations['twi-asante'] ||
          Object.values(item.translations).find(v => typeof v === 'string' && v.trim()) ||
          item.english;

        const normalizedTranslations: Record<GhanaianLanguage, string> = {
          'twi-asante': String(item.translations['twi-asante'] || fallbackPhrase),
          'twi-akuapem': String(item.translations['twi-akuapem'] || fallbackPhrase),
          'fante': String(item.translations['fante'] || fallbackPhrase),
          'ga': String(item.translations['ga'] || fallbackPhrase),
          'ewe': String(item.translations['ewe'] || fallbackPhrase),
          'dagbani': String(item.translations['dagbani'] || fallbackPhrase)
        };

        const rawCategory = item.category as AACCategory;
        validated.push({
          id: typeof item.id === 'string' && item.id ? item.id : `custom-${Date.now()}-${validated.length}`,
          icon: typeof item.icon === 'string' && item.icon ? item.icon : 'star',
          category: VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'needs',
          english: item.english.trim(),
          translations: normalizedTranslations,
          recordedAudioDataUrl:
            typeof item.recordedAudioDataUrl === 'string' ? item.recordedAudioDataUrl : undefined,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString()
        });
      }

      if (validated.length === 0) {
        return { success: false, count: 0, error: 'No valid custom cards were found in this backup file.' };
      }

      this.cards = validated;
      const savedOk = this.save();
      return {
        success: true,
        count: validated.length,
        error: savedOk
          ? undefined
          : 'Imported into current session, but browser storage quota was exceeded.'
      };
    } catch {
      return { success: false, count: 0, error: 'Invalid JSON file. Please select a valid Yenkasa backup.' };
    }
  }
}

export const voiceBankingService = new VoiceBankingService();
