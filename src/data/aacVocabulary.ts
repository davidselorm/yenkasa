import { AACTile } from '../types';

export const INITIAL_AAC_VOCABULARY: AACTile[] = [
  // --- EMERGENCY & SAFETY (RED) ---
  {
    id: 'emg-help-now',
    icon: 'alert-triangle',
    category: 'emergency',
    colorKey: 'red',
    english: 'Help me right now!',
    translations: {
      'twi-asante': 'Boa me ntɛm ara!',
      'twi-akuapem': 'Boa me ntɛm paa!',
      'fante': 'Boa me ntsɛmara!',
      'ga': 'Waami amrɔ nɛ!',
      'ewe': 'Kpe ɖe ŋunye enumake!',
      'dagbani': 'Sɔŋ mi yoma!'
    },
    phonetics: {
      'twi-asante': 'bwah mee n-tem ah-rah',
      'twi-akuapem': 'bwah mee n-tem pah',
      'fante': 'bwah mee n-tsem-ah-rah',
      'ga': 'wah-mee ahm-raw neh',
      'ewe': 'kpeh deh ngoon-yeh eh-noo-mah-keh',
      'dagbani': 'sawng mee yoh-mah'
    },
    quickCode: '911'
  },
  {
    id: 'emg-fall',
    icon: 'alert-circle',
    category: 'emergency',
    colorKey: 'red',
    english: 'I fell down / I need assistance',
    translations: {
      'twi-asante': "M'ahwe fam, boa me!",
      'twi-akuapem': 'Mahwe ase, boa me!',
      'fante': "M'ahwe famu, boa me!",
      'ga': 'Minyɔ shi, waami!',
      'ewe': 'Mede anyi, kpe ɖe ŋunye!',
      'dagbani': 'N lu ya tiŋa, sɔŋ mi!'
    },
    quickCode: 'FALL'
  },
  {
    id: 'emg-choke',
    icon: 'activity',
    category: 'emergency',
    colorKey: 'red',
    english: 'I cannot breathe well',
    translations: {
      'twi-asante': 'Mentumi nnye me home yie',
      'twi-akuapem': 'Mentumi nhome yiye',
      'fante': "Montumi nnye m'ahome yie",
      'ga': 'Minyɛɛ mimu mumɔ jogbaŋŋ',
      'ewe': 'Nyemete ŋu le gbɔgbɔm nyuie o',
      'dagbani': 'N ku too vɔhimsa viɛnyɛla'
    },
    quickCode: 'BREATHE'
  },
  {
    id: 'emg-stop',
    icon: 'shield-alert',
    category: 'emergency',
    colorKey: 'red',
    english: 'Stop that! Leave me alone',
    translations: {
      'twi-asante': 'Gyae me! Gyae saa!',
      'twi-akuapem': 'Gyae me! Gyae saa ara!',
      'fante': 'Gyaa me! Gyaa dɛm!',
      'ga': 'Kpa kɛkɛ! Shi mi!',
      'ewe': 'Tɔ! Dzudzɔ na nye!',
      'dagbani': 'Cheli! Bahim ma!'
    },
    quickCode: 'STOP'
  },

  // --- GREETINGS & SOCIAL (PINK) ---
  {
    id: 'greet-morning',
    icon: 'sun-medium',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Good Morning',
    translations: {
      'twi-asante': 'Mema wo akye',
      'twi-akuapem': 'Maakye',
      'fante': 'Me kyea wo',
      'ga': 'Awula nyoŋmɔ / Oyiwala',
      'ewe': 'Ŋdi na wò',
      'dagbani': 'Desiba'
    },
    phonetics: {
      'twi-asante': 'meh-mah woh ah-chyeh',
      'twi-akuapem': 'mah-chyeh',
      'ga': 'ah-woo-lah nyohng-maw',
      'ewe': 'ng-dee nah woh',
      'dagbani': 'deh-see-bah'
    }
  },
  {
    id: 'greet-afternoon',
    icon: 'sun',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Good Afternoon',
    translations: {
      'twi-asante': 'Mema wo aha',
      'twi-akuapem': 'Maaha',
      'fante': 'Me ma wo aha',
      'ga': 'Mane oyiwala',
      'ewe': 'Ŋdɔ na wò',
      'dagbani': 'Antire'
    }
  },
  {
    id: 'greet-evening',
    icon: 'moon',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Good Evening',
    translations: {
      'twi-asante': 'Mema wo adwo',
      'twi-akuapem': 'Maadwo',
      'fante': 'Me ma wo adwo',
      'ga': 'Gbɛkɛ oyiwala',
      'ewe': 'Fiẽ na wò',
      'dagbani': 'Aninula'
    }
  },
  {
    id: 'greet-welcome',
    icon: 'handshake',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Welcome!',
    translations: {
      'twi-asante': 'Akwaaba!',
      'twi-akuapem': 'Akwaaba!',
      'fante': 'Akwaaba!',
      'ga': 'Atuu / Baa jogbaŋŋ!',
      'ewe': 'Woezɔ!',
      'dagbani': 'Marhaba!'
    }
  },
  {
    id: 'greet-thank-you',
    icon: 'heart-handshake',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Thank you very much',
    translations: {
      'twi-asante': 'Medase pa ara',
      'twi-akuapem': 'Meda wo ase paa',
      'fante': 'Medaase pii',
      'ga': 'Minge Oyiwala donn',
      'ewe': 'Akpe na wò ŋutɔ',
      'dagbani': 'M-pua pam / Naa'
    },
    phonetics: {
      'twi-asante': 'meh-dah-seh pah ah-rah',
      'twi-akuapem': 'meh-dah woh ah-seh pah',
      'ga': 'meen-geh oh-yee-wah-lah don',
      'ewe': 'ahk-peh nah woh ngoo-taw'
    }
  },
  {
    id: 'greet-please',
    icon: 'help-circle',
    category: 'greetings',
    colorKey: 'pink',
    english: 'Please / Excuse me',
    translations: {
      'twi-asante': 'Me paakyɛw',
      'twi-akuapem': 'Mepa wo kyɛw',
      'fante': 'Mepawkyɛw',
      'ga': 'Ofaine',
      'ewe': 'Meɖekuku',
      'dagbani': 'M-bɔri mi'
    },
    phonetics: {
      'twi-asante': 'meh pah-chew',
      'twi-akuapem': 'meh-pah woh chew',
      'ga': 'oh-fah-ee-neh',
      'ewe': 'meh-deh-koo-koo'
    }
  },
  {
    id: 'greet-how-are-you',
    icon: 'smile',
    category: 'greetings',
    colorKey: 'pink',
    english: 'How are you doing?',
    translations: {
      'twi-asante': 'Wo ho te sɛn?',
      'twi-akuapem': 'Wo ho te dɛn?',
      'fante': 'Wo ho tse dɛn?',
      'ga': 'Teŋ tɛŋ oyɔɔ?',
      'ewe': 'Aleke nte le wò me?',
      'dagbani': 'Wula nyiri?'
    }
  },
  {
    id: 'greet-fine',
    icon: 'check-circle-2',
    category: 'greetings',
    colorKey: 'pink',
    english: 'I am fine / All is well',
    translations: {
      'twi-asante': 'Me ho yɛ, asomdwoe',
      'twi-akuapem': 'Me ho yɛ, asomdwee',
      'fante': 'Me ho yɛ, asomdwee',
      'ga': 'Miyɛ jogbaŋŋ, hejɔlɛ',
      'ewe': 'Meli nyuie, fafa le eme',
      'dagbani': 'Alaafee bɛni, suhudoo'
    }
  },
  {
    id: 'greet-yes',
    icon: 'thumbs-up',
    category: 'greetings',
    colorKey: 'green',
    english: 'Yes',
    translations: {
      'twi-asante': 'Aane',
      'twi-akuapem': 'Yiw',
      'fante': 'Nyew',
      'ga': 'Hɛɛ',
      'ewe': 'Ɛ̃ɛ̃',
      'dagbani': 'Iyi'
    }
  },
  {
    id: 'greet-no',
    icon: 'thumbs-down',
    category: 'greetings',
    colorKey: 'red',
    english: 'No',
    translations: {
      'twi-asante': 'Dabi',
      'twi-akuapem': 'Daabi',
      'fante': 'Oho',
      'ga': 'Dabi',
      'ewe': 'Ao',
      'dagbani': 'A-a'
    }
  },

  // --- FOOD & DRINKS (AMBER/ORANGE) ---
  {
    id: 'food-water',
    icon: 'droplets',
    category: 'food',
    colorKey: 'orange',
    english: 'Water to drink',
    translations: {
      'twi-asante': 'Nsuo a mɛnom',
      'twi-akuapem': 'Nsu a mɛnom',
      'fante': 'Nsu a menom',
      'ga': 'Nu ni manu',
      'ewe': 'Tsi mano',
      'dagbani': 'Kom ni n-nyu'
    }
  },
  {
    id: 'food-cold-water',
    icon: 'sparkles',
    category: 'food',
    colorKey: 'orange',
    english: 'Chilled / Cold Water',
    translations: {
      'twi-asante': 'Nsuo nwunu',
      'twi-akuapem': 'Nsu nwunu',
      'fante': 'Nsu nwun',
      'ga': 'Nu fɛɔɔ',
      'ewe': 'Tsi faafĩ',
      'dagbani': 'Kom maasim'
    }
  },
  {
    id: 'food-waakye',
    icon: 'utensils',
    category: 'food',
    colorKey: 'orange',
    english: 'Waakye with Shito & Egg',
    translations: {
      'twi-asante': 'Waakye ne shito ne kosua',
      'twi-akuapem': 'Waakye ne shito ne kesua',
      'fante': 'Waakye na shito na nkesua',
      'ga': 'Waakye kɛ shito kɛ wolo',
      'ewe': 'Waakye kple shito kple azi',
      'dagbani': 'Waakye mini shito mini gala'
    }
  },
  {
    id: 'food-jollof',
    icon: 'soup',
    category: 'food',
    colorKey: 'orange',
    english: 'Ghana Jollof Rice',
    translations: {
      'twi-asante': 'Ghana Jollof ne nam',
      'twi-akuapem': 'Ghana Jollof ne nam',
      'fante': 'Ghana Jollof na nam',
      'ga': 'Ghana Jollof kɛ loo',
      'ewe': 'Ghana Jollof kple lã',
      'dagbani': 'Ghana Jollof mini nim'
    }
  },
  {
    id: 'food-fufu',
    icon: 'coffee',
    category: 'food',
    colorKey: 'orange',
    english: 'Fufu and Light Soup / Abenkwan',
    translations: {
      'twi-asante': 'Fufu ne nkrakra / abenkwan',
      'twi-akuapem': 'Fufuo ne nkrakra / abɛnkwan',
      'fante': 'Fufuw na nkrakra',
      'ga': 'Fufu kɛ wonu',
      'ewe': 'Fufu kple detsĩ',
      'dagbani': 'Fufu mini saɣim tiim'
    }
  },
  {
    id: 'food-banku',
    icon: 'utensils-crossed',
    category: 'food',
    colorKey: 'orange',
    english: 'Banku and Grilled Tilapia',
    translations: {
      'twi-asante': 'Banku ne Tilapia',
      'twi-akuapem': 'Banku ne apataa a wɔatoto',
      'fante': 'Banku na Tilapia',
      'ga': 'Banku kɛ Tilapia gbalamɔ',
      'ewe': 'Akple kple Tilapia mimie',
      'dagbani': 'Banku mini zahim yuma'
    }
  },
  {
    id: 'food-koko',
    icon: 'cup-soda',
    category: 'food',
    colorKey: 'orange',
    english: 'Hausa Koko & Koose / Bofrot',
    translations: {
      'twi-asante': 'Hausa Koko ne Koose',
      'twi-akuapem': 'Hausa Koko ne Koose',
      'fante': 'Hausa Koko na Koose',
      'ga': 'Hausa Koko kɛ Koose',
      'ewe': 'Hausa Koko kple Koose',
      'dagbani': 'Koko mini Koose'
    }
  },
  {
    id: 'food-hungry',
    icon: 'clock',
    category: 'food',
    colorKey: 'blue',
    english: 'I am hungry / I want to eat',
    translations: {
      'twi-asante': 'Kɔm de me, mepɛ aduane',
      'twi-akuapem': 'Ɔkɔm de me, mepɛ aduan',
      'fante': 'Kɔm dze me, mepɛ edziban',
      'ga': 'Hɔmɔ miiyemi, miitao niyenii',
      'ewe': 'Dɔ le wuyem, medi nuɖuɖu',
      'dagbani': 'Kum mali ma, m-bɔri bindirigu'
    }
  },

  // --- HEALTH & BODY (GREEN/EMERALD) ---
  {
    id: 'hlth-headache',
    icon: 'heart-pulse',
    category: 'health',
    colorKey: 'blue',
    english: 'I have a severe headache',
    translations: {
      'twi-asante': 'Me ti pae me dodo',
      'twi-akuapem': 'Me ti yɛ me yaw paa',
      'fante': 'Me tsir pae me papaapa',
      'ga': 'Miyiitso eegbami naakpa',
      'ewe': 'Ta le veyem ŋutɔ',
      'dagbani': 'N-zuɣu dɔrimi pam'
    }
  },
  {
    id: 'hlth-stomach',
    icon: 'stethoscope',
    category: 'health',
    colorKey: 'blue',
    english: 'My stomach / tummy hurts',
    translations: {
      'twi-asante': 'Me yafunu yɛ me ya',
      'twi-akuapem': 'Me yafun yɛ me yaw',
      'fante': 'Me yafun yɛ me ya',
      'ga': 'Mimusɔŋ eedɔmi',
      'ewe': 'Dɔme le veyem',
      'dagbani': 'M-pulor dɔrimi'
    }
  },
  {
    id: 'hlth-medicine',
    icon: 'pill',
    category: 'health',
    colorKey: 'green',
    english: 'It is time for my medication',
    translations: {
      'twi-asante': 'Ɛberɛ aso sɛ menom aduro',
      'twi-akuapem': 'Bere aso sɛ menom aduru',
      'fante': 'Aber aso dɛ menom edur',
      'ga': 'Be eshɛ ni manu tsofa',
      'ewe': 'Ɣeyiɣi ɖo be mano atike',
      'dagbani': 'Saha paagi ni n-nyu tilaa'
    }
  },
  {
    id: 'hlth-doctor',
    icon: 'heart',
    category: 'health',
    colorKey: 'green',
    english: 'Call the doctor / nurse',
    translations: {
      'twi-asante': 'Frɛ dɔkota anaa nɛɛse no ma me',
      'twi-akuapem': 'Frɛ oduruyɛfo anaa nɛɛse no ma me',
      'fante': 'Frɛ dɔketa anaa nɛɛse no ma me',
      'ga': 'Tsɛ dɔkita loo nɛɛsi lɛ ohalami',
      'ewe': 'Yɔ dɔketa alo dɔyɔla la nam',
      'dagbani': 'Boli dɔketa bee dɔɣiri tiim ma'
    }
  },
  {
    id: 'hlth-dizzy',
    icon: 'zap',
    category: 'health',
    colorKey: 'blue',
    english: 'I feel dizzy / weak',
    translations: {
      'twi-asante': "M'ani so yɛ me tumm, ahoɔden asa",
      'twi-akuapem': "M'ani so biribiri, m'ahoɔden asa",
      'fante': "M'anyi do yɛ me kusuu",
      'ga': 'Mihingmɛi huŋhuŋ, hegbalamɔ',
      'ewe': 'Ŋkume do biɖibiɖi, ŋusẽ vɔ lem',
      'dagbani': 'N-nini lebgimi, n-kpaŋmaŋ gbarigiya'
    }
  },
  {
    id: 'hlth-sleep',
    icon: 'bed-double',
    category: 'health',
    colorKey: 'blue',
    english: 'I need to rest and sleep',
    translations: {
      'twi-asante': "Mepɛ sɛ me kɔda gye m'ahome",
      'twi-akuapem': "Mepɛ sɛ mekɔda na magye m'ahome",
      'fante': "Mepɛ dɛ mokɔda gye m'ahome",
      'ga': 'Miitao mawɔ koni majɔ mihe',
      'ewe': 'Medi be mamlɔ anyi aɖe ɖeɖi',
      'dagbani': 'M-bɔri ni n-gbihim biɛla'
    }
  },

  // --- DAILY NEEDS (SKY BLUE) ---
  {
    id: 'need-washroom',
    icon: 'door-open',
    category: 'needs',
    colorKey: 'blue',
    english: 'I need to use the washroom / toilet',
    translations: {
      'twi-asante': 'Mepɛ sɛ mekɔ agyananbea / tiafi',
      'twi-akuapem': 'Mepɛ sɛ mekɔ agyanan / tiafi',
      'fante': 'Mepɛ dɛ mokɔ fie / agyananbea',
      'ga': 'Miitao maya kɔɔlet / tiafi',
      'ewe': 'Medi be mayi afɔɖiƒe / kɔdzi',
      'dagbani': 'M-bɔri duɣu chandi'
    }
  },
  {
    id: 'need-cold',
    icon: 'thermometer-snowflake',
    category: 'needs',
    colorKey: 'blue',
    english: 'I am feeling cold / cover me',
    translations: {
      'twi-asante': 'Awɔ de me, kata me so',
      'twi-akuapem': 'Awɔw de me, kata me so',
      'fante': 'Awɔw dze me, kata mo do',
      'ga': 'Fɛi miiyemi, ha amoo mi',
      'ewe': 'Vuvɔ le wuyem, tsɔ kɔnu tsyɔ dzinye',
      'dagbani': 'Maasim mali ma, lim ma'
    }
  },
  {
    id: 'need-hot',
    icon: 'flame',
    category: 'needs',
    colorKey: 'blue',
    english: 'I feel very hot / turn on fan',
    translations: {
      'twi-asante': 'Ahuhuro de me, bue fan no',
      'twi-akuapem': 'Ahuhuru de me, bue fan no',
      'fante': 'Hyehyew dze me, bue mframa adaka no',
      'ga': 'La miiyemi, tswaa fan lɛ',
      'ewe': 'Dzo le wuyem, si fan la',
      'dagbani': 'Tulim mali ma, kpuɣi fan maa'
    }
  },
  {
    id: 'need-phone',
    icon: 'phone',
    category: 'needs',
    colorKey: 'orange',
    english: 'Pass me my phone',
    translations: {
      'twi-asante': 'Fa me fon ma me',
      'twi-akuapem': 'Fa me fon brɛ me',
      'fante': 'Fa me fon brɛ me',
      'ga': 'Ha mi mifone',
      'ewe': 'Tsɔ nye ka la nam',
      'dagbani': 'Ti ma n-fɔn'
    }
  },

  // --- TRANSIT & TROTRO (INDIGO) ---
  {
    id: 'tr-mate-stop',
    icon: 'bus',
    category: 'transit',
    colorKey: 'orange',
    english: 'Mate, I will alight here! Stop!',
    translations: {
      'twi-asante': 'Mate! Mesi ha! Gyina ha!',
      'twi-akuapem': 'Mate! Mesi wɔ ha! Gyina!',
      'fante': 'Kɔndɔktɔ! Mobi si ha! Gyina ha!',
      'ga': 'Mate! Makpɛ bi! Damɔ bi!',
      'ewe': 'Mate! Maɖi afisia! Tɔ ɖe afisia!',
      'dagbani': 'Gbanzaba! N yɛn shee la kpe! Zaŋmi!'
    },
    phonetics: {
      'twi-asante': 'mah-tay! meh-see hah! jee-nah hah!',
      'twi-akuapem': 'mah-tay! meh-see waw hah! jee-nah!',
      'ga': 'mah-teh! mah-kpeh bee! dah-maw bee!'
    }
  },
  {
    id: 'tr-drop-front',
    icon: 'fast-forward',
    category: 'transit',
    colorKey: 'orange',
    english: 'Move a bit forward before stopping',
    translations: {
      'twi-asante': "Kɔ w'anim kakra",
      'twi-akuapem': "Kɔ w'anim kakraa bi",
      'fante': "Kɔ w'enyim kakra",
      'ga': 'Yaa hiɛ fioo',
      'ewe': 'Yi ŋgɔ vie',
      'dagbani': 'Chaŋ tooni biɛla'
    }
  },
  {
    id: 'tr-fare-howmuch',
    icon: 'banknote',
    category: 'transit',
    colorKey: 'orange',
    english: 'How much is the trotro fare?',
    translations: {
      'twi-asante': 'Sika no yɛ ahe?',
      'twi-akuapem': 'Ɛka no yɛ ahe?',
      'fante': 'Sika no yɛ ahen?',
      'ga': 'Shika lɛ enyɛ?',
      'ewe': 'Ga la nye nenie?',
      'dagbani': 'Liɣiri maa nyɛla ala?'
    }
  },
  {
    id: 'tr-circle',
    icon: 'map-pin',
    category: 'transit',
    colorKey: 'orange',
    english: 'Circle / Kwame Nkrumah Interchange',
    translations: {
      'twi-asante': 'Circle / Nkrumah Interchange',
      'twi-akuapem': 'Circle / Nkrumah Interchange',
      'fante': 'Circle / Nkrumah Interchange',
      'ga': 'Circle / Sakumo',
      'ewe': 'Circle / Nkrumah Interchange',
      'dagbani': 'Circle / Tamale Station'
    }
  },
  {
    id: 'tr-change',
    icon: 'coins',
    category: 'transit',
    colorKey: 'orange',
    english: 'I have small money / exact change',
    translations: {
      'twi-asante': 'Mewɔ sika nketenkete pɛpɛɛpɛ',
      'twi-akuapem': 'Mewɔ sika nketewa pɛpɛɛpɛ',
      'fante': 'Mowɔ sika ntsentsen pɛpɛɛpɛ',
      'ga': 'Miyɛ shika bibii pɛpɛɛpɛ',
      'ewe': 'Ga suewo le asinye pɛpɛɛpɛ',
      'dagbani': 'N mali liɣiri bihi pɛpɛɛpɛ'
    }
  },

  // --- MARKET & COMMERCE (TEAL) ---
  {
    id: 'mkt-howmuch',
    icon: 'tag',
    category: 'market',
    colorKey: 'orange',
    english: 'How much does this cost?',
    translations: {
      'twi-asante': 'Eyi boɔ yɛ ahe?',
      'twi-akuapem': 'Eyi bo yɛ ahe?',
      'fante': 'Iyi bo yɛ ahen?',
      'ga': 'Enɛ ji enyɛ?',
      'ewe': 'Esia nye nenie?',
      'dagbani': 'Ŋɔ bɔla ala?'
    }
  },
  {
    id: 'mkt-reduce',
    icon: 'percent',
    category: 'market',
    colorKey: 'green',
    english: 'Please discount or reduce the price',
    translations: {
      'twi-asante': 'Tee so kakra ma me, mepaakyɛw',
      'twi-akuapem': 'Te so kakra ma me, mepa wo kyɛw',
      'fante': 'Tse do kakra ma me, mepawkyɛw',
      'ga': 'Gblaa nɔ fioo ohalami, ofaine',
      'ewe': 'Ɖe edzi vie nam meɖekuku',
      'dagbani': 'Filim biɛla ti ma, m-bɔri mi'
    }
  },
  {
    id: 'mkt-momo',
    icon: 'credit-card',
    category: 'market',
    colorKey: 'orange',
    english: 'Can I pay you via MTN MoMo / Telecel Cash?',
    translations: {
      'twi-asante': 'Metumi de Mobile Money (MoMo) atua?',
      'twi-akuapem': 'Metumi de Mobile Money (MoMo) atua ka?',
      'fante': 'Mobotum mede MoMo atua?',
      'ga': 'Mabaanyɛ makɛ MoMo awo?',
      'ewe': 'Mate ŋu aɖo MoMo na wòa?',
      'dagbani': 'N ni tooi yo MoMo?'
    }
  },

  // --- FAMILY & PEOPLE (PURPLE/YELLOW) ---
  {
    id: 'fam-mother',
    icon: 'user',
    category: 'family',
    colorKey: 'yellow',
    english: 'Mother / Mom',
    translations: {
      'twi-asante': 'Maame / Ɛna',
      'twi-akuapem': 'Maame / Me na',
      'fante': 'Maame / Naa',
      'ga': 'Awo / Mami',
      'ewe': 'Da / Dada / Nɔnye',
      'dagbani': 'M-ma'
    }
  },
  {
    id: 'fam-father',
    icon: 'user-check',
    category: 'family',
    colorKey: 'yellow',
    english: 'Father / Dad',
    translations: {
      'twi-asante': 'Papa / Agya',
      'twi-akuapem': 'Papa / Agya',
      'fante': 'Egya / Papa',
      'ga': 'Ataa / Tsɛ',
      'ewe': 'Tɔ / Tɔnye / Papa',
      'dagbani': 'M-ba'
    }
  },
  {
    id: 'fam-child',
    icon: 'baby',
    category: 'family',
    colorKey: 'yellow',
    english: 'My Child / Baby',
    translations: {
      'twi-asante': 'Me ba',
      'twi-akuapem': 'Me ba',
      'fante': 'Me ba',
      'ga': 'Mibii',
      'ewe': 'Vinye',
      'dagbani': 'M-bia'
    }
  },
  {
    id: 'fam-caregiver',
    icon: 'users',
    category: 'family',
    colorKey: 'yellow',
    english: 'My Caregiver / Assistant',
    translations: {
      'twi-asante': 'Me boafo',
      'twi-akuapem': 'Me hwɛfo / Me boafo',
      'fante': 'Me boafo',
      'ga': 'Miwaalɔ',
      'ewe': 'Kpedenunyetɔ',
      'dagbani': 'N-sɔŋda'
    }
  }
];
