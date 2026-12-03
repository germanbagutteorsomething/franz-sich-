import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import familySceneImg from '../assets/images/family_paris_scene_1796231083387.jpg';
import {
  FAMILY_SENTENCE_PUZZLES,
  SAMPLE_FAMILY_MOREAU,
} from '../data/curriculum';
import {CustomFamilyMember, LearningProgress} from '../types/learning';
import {playCorrectSound, playWrongSound} from '../utils/sounds';
import {speakFrench} from '../utils/speech';

interface FamilyStudioProps {
  progress: LearningProgress;
  customFamily: CustomFamilyMember[];
  onSaveCustomFamily: (members: CustomFamilyMember[]) => void;
  onPuzzleSolved: (puzzleId: string) => void;
}

type FamilyTab = 'explore' | 'builder' | 'puzzle';

const ROLE_META: Record<
  CustomFamilyMember['role'],
  {
    labelDe: string;
    possessiveFr: string;
    nounFr: string;
    pronounFr: string;
    isFemale: boolean;
  }
> = {
  mother: {
    labelDe: 'Mutter',
    possessiveFr: 'ma',
    nounFr: 'mère',
    pronounFr: 'elle',
    isFemale: true,
  },
  father: {
    labelDe: 'Vater',
    possessiveFr: 'mon',
    nounFr: 'père',
    pronounFr: 'il',
    isFemale: false,
  },
  sister: {
    labelDe: 'Schwester',
    possessiveFr: 'ma',
    nounFr: 'sœur',
    pronounFr: 'elle',
    isFemale: true,
  },
  brother: {
    labelDe: 'Bruder',
    possessiveFr: 'mon',
    nounFr: 'frère',
    pronounFr: 'il',
    isFemale: false,
  },
  grandmother: {
    labelDe: 'Oma',
    possessiveFr: 'ma',
    nounFr: 'grand-mère',
    pronounFr: 'elle',
    isFemale: true,
  },
  grandfather: {
    labelDe: 'Opa',
    possessiveFr: 'mon',
    nounFr: 'grand-père',
    pronounFr: 'il',
    isFemale: false,
  },
  pet_dog: {
    labelDe: 'Hund',
    possessiveFr: 'mon',
    nounFr: 'chien',
    pronounFr: 'il',
    isFemale: false,
  },
  pet_cat: {
    labelDe: 'Katze',
    possessiveFr: 'mon',
    nounFr: 'chat',
    pronounFr: 'il',
    isFemale: false,
  },
};

const TRAIT_OPTIONS = [
  {value: 'sympa', label: 'sympa (nett)'},
  {value: 'drôle', label: 'drôle (lustig)'},
  {value: 'sportif/sportive', label: 'sportif / sportive (sportlich)'},
  {value: 'gentil/gentille', label: 'gentil / gentille (lieb)'},
  {value: 'patient/patiente', label: 'patient / patiente (geduldig)'},
  {value: 'mignon/mignonne', label: 'mignon / mignonne (niedlich)'},
];

const HOBBY_OPTIONS = [
  'le foot',
  'la musique',
  'la lecture',
  'le vélo',
  'la natation',
  'les jeux vidéo',
  'la cuisine',
  'courir dans le parc',
];

function formatTraitForGender(trait: string, isFemale: boolean): string {
  if (!trait.includes('/')) return trait;
  const [mForm, fForm] = trait.split('/');
  return isFemale ? fForm : mForm;
}

export const FamilyStudio: React.FC<FamilyStudioProps> = ({
  progress,
  customFamily,
  onSaveCustomFamily,
  onPuzzleSolved,
}) => {
  const [tab, setTab] = useState<FamilyTab>('explore');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    SAMPLE_FAMILY_MOREAU[2].id
  );
  const [imgFailed, setImgFailed] = useState(false);

  // Builder state
  const [myName, setMyName] = useState('Lukas');
  const [myAge, setMyAge] = useState('12');
  const [myCity, setMyCity] = useState('Düsseldorf');
  const [copied, setCopied] = useState(false);

  // Puzzle state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [puzzleResult, setPuzzleResult] = useState<'correct' | 'wrong' | null>(
    null
  );

  const selectedSample =
    SAMPLE_FAMILY_MOREAU.find((m) => m.id === selectedSampleId) ??
    SAMPLE_FAMILY_MOREAU[0];

  const generatedSpeech = useMemo(() => {
    const intro = `Salut ! Je m’appelle ${myName || 'Lukas'}, j’ai ${
      myAge || '12'
    } ans et j’habite à ${myCity || 'Cologne'}. Je vais te présenter ma famille.`;

    const memberParagraphs = customFamily.map((m) => {
      const meta = ROLE_META[m.role];
      const capPronoun = meta.pronounFr === 'elle' ? 'Elle' : 'Il';
      const trait = formatTraitForGender(m.trait, meta.isFemale);
      const cleanName = m.name.trim() || meta.labelDe;
      const cleanAge = m.age.trim() || '10';
      return `Voici ${meta.possessiveFr} ${meta.nounFr} ${cleanName}. ${capPronoun} a ${cleanAge} ans. ${capPronoun} est ${trait} et ${meta.pronounFr} aime ${m.hobby}.`;
    });

    return [intro, ...memberParagraphs].join(' ');
  }, [myName, myAge, myCity, customFamily]);

  const handleAddMember = () => {
    const next: CustomFamilyMember = {
      id: `mem-${Date.now()}`,
      role: 'brother',
      name: 'Jonas',
      age: '14',
      trait: 'drôle',
      hobby: 'le foot',
    };
    onSaveCustomFamily([...customFamily, next]);
  };

  const handleUpdateMember = (
    id: string,
    patch: Partial<CustomFamilyMember>
  ) => {
    const updated = customFamily.map((m) =>
      m.id === id ? {...m, ...patch} : m
    );
    onSaveCustomFamily(updated);
  };

  const handleRemoveMember = (id: string) => {
    if (customFamily.length <= 1) return;
    onSaveCustomFamily(customFamily.filter((m) => m.id !== id));
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(generatedSpeech);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  // Puzzle helpers
  const activePuzzle = FAMILY_SENTENCE_PUZZLES[puzzleIdx];
  const shuffledTokens = useMemo(() => {
    const indexed = activePuzzle.correctTokens.map((word, idx) => ({
      word,
      idx,
    }));
    // Deterministic Fisher-Yates shuffle seeded by puzzle index
    const arr = [...indexed];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (i * 7 + puzzleIdx * 3 + 5) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [activePuzzle, puzzleIdx]);

  const builtWords = pickedIndices.map((idx) => shuffledTokens[idx].word);

  const handleCheckPuzzle = () => {
    const built = builtWords.join(' ');
    const target = activePuzzle.correctTokens.join(' ');
    if (built === target) {
      playCorrectSound();
      setPuzzleResult('correct');
      onPuzzleSolved(activePuzzle.id);
      speakFrench(target);
    } else {
      playWrongSound();
      setPuzzleResult('wrong');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs text-slate-500">
            Cornelsen Unité 2 · Découvertes Leçon 2–3 · Schwerpunkt Sprechen & Schreiben
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Familie vorstellen (Présenter sa famille)
          </h1>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
          role="tablist"
          aria-label="Familie-Studio Bereiche"
        >
          {(
            [
              {id: 'explore', label: 'Familie Moreau (Beispiel)'},
              {id: 'builder', label: 'Mein Familien-Steckbrief'},
              {id: 'puzzle', label: 'Satzbau-Puzzle'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'explore' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="h-72 sm:h-80 bg-slate-100 overflow-hidden">
              {!imgFailed ? (
                <img
                  src={familySceneImg}
                  alt="Die französische Familie Moreau auf ihrem Pariser Balkon mit Oma, Eltern, Kindern und Hund"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-600 p-6">
                  <Users className="w-8 h-8 text-blue-700 mb-2" />
                  <p className="font-display font-semibold">La famille Moreau à Paris</p>
                </div>
              )}
            </div>
            <div className="p-5 border-t border-slate-100 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  La famille Moreau à Paris
                </h2>
                <p className="text-sm text-slate-600">
                  Klicke rechts auf ein Familienmitglied, um dir anzuhören, wie man Alter, Charakter und Hobbys auf Französisch vorstellt.
                </p>
              </div>
              <div className="text-xs text-slate-500 font-mono">
                Wichtige Verben: s’appeler · avoir (Alter!) · être (Charakter) · aimer
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {SAMPLE_FAMILY_MOREAU.map((member) => {
                const active = member.id === selectedSample.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedSampleId(member.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-white border-blue-700 ring-1 ring-blue-700'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="font-display font-bold text-sm text-slate-900">
                      {member.name}
                    </p>
                    <p className="text-xs text-blue-700 mt-0.5">{member.relationFr}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{member.relationDe}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 flex-1">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {selectedSample.relationFr} · {selectedSample.age} ans
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                    {selectedSample.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => speakFrench(selectedSample.introFr)}
                  className="px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Vorlesen</span>
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                <p className="text-base font-medium text-slate-900 leading-relaxed">
                  „{selectedSample.introFr}“
                </p>
                <p className="text-sm text-slate-600">{selectedSample.introDe}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <p className="text-slate-500">Eigenschaft (être)</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedSample.traitFr} ({selectedSample.traitDe})
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <p className="text-slate-500">Hobby (aimer)</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedSample.hobbyFr} ({selectedSample.hobbyDe})
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Form Builder */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                1. Über dich (Moi)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                <div>
                  <label htmlFor="my-name" className="block text-xs text-slate-600 mb-1">
                    Dein Vorname
                  </label>
                  <input
                    id="my-name"
                    type="text"
                    value={myName}
                    onChange={(e) => setMyName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="my-age" className="block text-xs text-slate-600 mb-1">
                    Dein Alter
                  </label>
                  <input
                    id="my-age"
                    type="number"
                    min={9}
                    max={18}
                    value={myAge}
                    onChange={(e) => setMyAge(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="my-city" className="block text-xs text-slate-600 mb-1">
                    Deine Stadt
                  </label>
                  <input
                    id="my-city"
                    type="text"
                    value={myCity}
                    onChange={(e) => setMyCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. Deine Familienmitglieder
                </h2>
                <button
                  type="button"
                  onClick={handleAddMember}
                  className="px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Person hinzufügen</span>
                </button>
              </div>

              <div className="space-y-3">
                {customFamily.map((member) => (
                  <div
                    key={member.id}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-xs text-slate-500 mb-1">
                          Verwandtschaft
                        </label>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            handleUpdateMember(member.id, {
                              role: e.target.value as CustomFamilyMember['role'],
                            })
                          }
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-md"
                        >
                          {Object.entries(ROLE_META).map(([key, info]) => (
                            <option key={key} value={key}>
                              {info.labelDe} ({info.possessiveFr} {info.nounFr})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-xs text-slate-500 mb-1">Name</label>
                        <input
                          type="text"
                          value={member.name}
                          onChange={(e) =>
                            handleUpdateMember(member.id, {name: e.target.value})
                          }
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs text-slate-500 mb-1">Alter</label>
                        <input
                          type="text"
                          value={member.age}
                          onChange={(e) =>
                            handleUpdateMember(member.id, {age: e.target.value})
                          }
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-md tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          disabled={customFamily.length <= 1}
                          aria-label="Entfernen"
                          className="p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">
                          Eigenschaft
                        </label>
                        <select
                          value={member.trait}
                          onChange={(e) =>
                            handleUpdateMember(member.id, {trait: e.target.value})
                          }
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-md"
                        >
                          {TRAIT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">
                          Lieblingshobby
                        </label>
                        <select
                          value={member.hobby}
                          onChange={(e) =>
                            handleUpdateMember(member.id, {hobby: e.target.value})
                          }
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-md"
                        >
                          {HOBBY_OPTIONS.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live French Speech Output */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Dein französischer Vortrag
              </h2>
              <button
                type="button"
                onClick={() => speakFrench(generatedSpeech)}
                className="px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Komplett anhören</span>
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm sm:text-base text-slate-900 leading-relaxed">
              {generatedSpeech}
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopyText}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Kopiert!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Text kopieren</span>
                  </>
                )}
              </button>
              <span className="text-xs text-slate-500">
                Automatisch im Browser gespeichert
              </span>
            </div>

            <div className="border-t border-slate-100 pt-4 text-xs text-slate-600 space-y-1.5">
              <p className="font-semibold text-slate-800">Grammatik-Check automatisch aktiv:</p>
              <p>
                Der Baukasten wählt automatisch <strong>mon</strong> oder <strong>ma</strong>, passt{' '}
                <strong>il / elle</strong> an und setzt weibliche Adjektivendungen (z. B.{' '}
                <em>sportif → sportive</em>).
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'puzzle' && (
        <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Satzbau-Puzzle{' '}
              <span className="tabular-nums font-medium text-slate-800">
                {puzzleIdx + 1} / {FAMILY_SENTENCE_PUZZLES.length}
              </span>
            </span>
            <span className="tabular-nums">
              Gelöst: {progress.completedPuzzles.length} / {FAMILY_SENTENCE_PUZZLES.length}
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-slate-500">Bilde den französischen Satz zu:</p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              „{activePuzzle.promptDe}“
            </h2>
          </div>

          {/* Built Sentence Area */}
          <div className="min-h-[72px] p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center gap-2">
            {pickedIndices.length === 0 ? (
              <span className="text-sm text-slate-400">
                Klicke unten die Wörter in der richtigen Reihenfolge an...
              </span>
            ) : (
              pickedIndices.map((tokenIdx, pos) => (
                <button
                  key={`${tokenIdx}-${pos}`}
                  type="button"
                  onClick={() => {
                    setPickedIndices((prev) => prev.filter((_, i) => i !== pos));
                    setPuzzleResult(null);
                  }}
                  className="px-3 py-1.5 text-sm font-medium bg-white border border-blue-300 text-blue-900 rounded-md hover:bg-blue-50"
                >
                  {shuffledTokens[tokenIdx].word}
                </button>
              ))
            )}
          </div>

          {/* Word Bank */}
          <div className="flex flex-wrap gap-2">
            {shuffledTokens.map((item, idx) => {
              const used = pickedIndices.includes(idx);
              return (
                <button
                  key={`${item.word}-${idx}`}
                  type="button"
                  disabled={used}
                  onClick={() => {
                    setPickedIndices((prev) => [...prev, idx]);
                    setPuzzleResult(null);
                  }}
                  className={`px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    used
                      ? 'bg-slate-100 border-slate-200 text-slate-300'
                      : 'bg-white border-slate-300 text-slate-800 hover:border-blue-600 hover:bg-blue-50'
                  }`}
                >
                  {item.word}
                </button>
              );
            })}
          </div>

          {puzzleResult && (
            <div
              className={`p-4 rounded-lg border space-y-1.5 ${
                puzzleResult === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <p className="text-sm font-semibold flex items-center gap-1.5">
                {puzzleResult === 'correct' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Perfekt zusammengesetzt! (+20 XP)</span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    <span>Noch nicht ganz richtig – prüfe die Wortstellung!</span>
                  </>
                )}
              </p>
              <p className="text-xs">{activePuzzle.grammarHint}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCheckPuzzle}
                disabled={pickedIndices.length !== activePuzzle.correctTokens.length}
                className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40"
              >
                Satz prüfen
              </button>
              <button
                type="button"
                onClick={() => {
                  setPickedIndices([]);
                  setPuzzleResult(null);
                }}
                className="px-3.5 py-2.5 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Leeren</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {FAMILY_SENTENCE_PUZZLES.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPuzzleIdx(i);
                    setPickedIndices([]);
                    setPuzzleResult(null);
                  }}
                  className={`w-8 h-8 text-xs font-mono font-semibold rounded-md border ${
                    i === puzzleIdx
                      ? 'bg-blue-700 text-white border-blue-700'
                      : progress.completedPuzzles.includes(p.id)
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
