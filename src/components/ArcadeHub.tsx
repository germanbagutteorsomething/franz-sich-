import React, {useEffect, useMemo, useState} from 'react';
import {
  Award,
  Coins,
  Flame,
  Gamepad2,
  Heart,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import {CURRICULUM_UNITS, VOCAB_ITEMS} from '../data/curriculum';
import {LearningProgress, NavSection, VocabItem} from '../types/learning';
import {playCorrectSound, playWrongSound} from '../utils/sounds';
import {speakFrench} from '../utils/speech';
import {getAvailableXpTokens} from '../utils/storage';

interface ArcadeHubProps {
  progress: LearningProgress;
  onStartArcadeGame: (gameId: string, tokenCost: number) => boolean;
  onFinishArcadeGame: (gameId: string, score: number, bonusTokens?: number) => void;
  onNavigateToEarn: (section: NavSection) => void;
}

type ArcadeGameId = 'sprint' | 'magnet' | 'pairs';

interface GameCatalogItem {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  cost: number;
  rewardRule: string;
  badgeLabel: string;
}

const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'sprint',
    title: 'Pariser Wort-Sprint (60 Sek.)',
    subtitle:
      'Schnell-Quiz unter Zeitdruck! Mit jeder richtigen Antwort steigt dein Kombo-Multiplikator (×1 → ×2 → ×3).',
    cost: 15,
    rewardRule: 'Ab 120 Punkten gewinnst du +10 Bonus-Tokens zurück!',
    badgeLabel: 'Tempo & Wortschatz',
  },
  {
    id: 'magnet',
    title: 'Satz-Magnet (♥♥♥ Survival)',
    subtitle:
      'Baue 5 typische Klasse-7-Sätze in der richtigen Wortstellung – du hast 3 Herzen!',
    cost: 20,
    rewardRule: 'Schaffst du alle 5 Sätze mit Leben übrig, gibt es +15 Bonus-Tokens!',
    badgeLabel: 'Satzbau & Grammatik',
  },
  {
    id: 'pairs',
    title: 'Blitz-Paare (3 Runden)',
    subtitle:
      'Ordne in 3 Wellen je 5 französische Wörter ihren deutschen Bedeutungen so schnell wie möglich zu.',
    cost: 15,
    rewardRule: 'Mit höchstens 1 Fehlversuch gewinnst du +10 Bonus-Tokens!',
    badgeLabel: 'Konzentration & Reaktion',
  },
];

// ======================== GAME 1: 60s WORT-SPRINT ========================
interface SprintPrompt {
  item: VocabItem;
  promptLabel: string;
  options: string[];
  answer: string;
}

function buildSprintPrompt(pool: VocabItem[]): SprintPrompt {
  const item = pool[Math.floor(Math.random() * pool.length)] ?? VOCAB_ITEMS[0];
  const fr = item.article && !item.french.startsWith(item.article)
    ? `${item.article} ${item.french}`
    : item.french;
  const frToDe = Math.random() > 0.45;
  const others = VOCAB_ITEMS.filter((v) => v.id !== item.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  if (frToDe) {
    const options = [item.german, ...others.map((o) => o.german)].sort(
      () => Math.random() - 0.5
    );
    return {
      item,
      promptLabel: fr,
      options,
      answer: item.german,
    };
  }
  const options = [
    fr,
    ...others.map((o) =>
      o.article && !o.french.startsWith(o.article) ? `${o.article} ${o.french}` : o.french
    ),
  ].sort(() => Math.random() - 0.5);
  return {
    item,
    promptLabel: item.german,
    options,
    answer: fr,
  };
}

// ======================== GAME 2: SATZ-MAGNET ========================
interface MagnetSentence {
  promptDe: string;
  tokens: string[];
  answer: string;
  grammarNote: string;
}

const MAGNET_BANK: MagnetSentence[] = [
  {
    promptDe: 'Ich bin zwölf Jahre alt und habe eine Katze.',
    tokens: ["J'ai", 'douze', 'ans', 'et', "j'ai", 'un chat.'],
    answer: "J'ai douze ans et j'ai un chat.",
    grammarNote: 'Alter immer mit avoir (j’ai douze ans) + un chat (m.)!',
  },
  {
    promptDe: 'Meine Schwester heißt Léa und wohnt in Paris.',
    tokens: ['Ma sœur', "s'appelle", 'Léa', 'et', 'habite', 'à Paris.'],
    answer: "Ma sœur s'appelle Léa et habite à Paris.",
    grammarNote: 'Vor weiblicher sœur steht „ma“, vor Städten immer „à“.',
  },
  {
    promptDe: 'Wir haben heute keine Hausaufgaben.',
    tokens: ['Nous', "n'avons pas", 'de', 'devoirs', "aujourd'hui."],
    answer: "Nous n'avons pas de devoirs aujourd'hui.",
    grammarNote: 'Nach der Verneinung n’avons pas steht immer „de“!',
  },
  {
    promptDe: 'Es ist Viertel vor neun (8:45 Uhr).',
    tokens: ['Il est', 'neuf heures', 'moins', 'le quart.'],
    answer: 'Il est neuf heures moins le quart.',
    grammarNote: 'Viertel vor 9 bezieht sich auf die nächste Stunde (neuf heures).',
  },
  {
    promptDe: 'Morgen werde ich mit meinem Bruder Fußball spielen.',
    tokens: ['Demain,', 'je vais', 'jouer', 'au foot', 'avec mon frère.'],
    answer: 'Demain, je vais jouer au foot avec mon frère.',
    grammarNote: 'Futur proche: je vais + Infinitiv jouer.',
  },
  {
    promptDe: 'Ich mag Schokolade, aber ich hasse Käse.',
    tokens: ["J'aime", 'le chocolat,', 'mais', 'je déteste', 'le fromage.'],
    answer: "J'aime le chocolat, mais je déteste le fromage.",
    grammarNote: 'Nach aimer und détester steht der bestimmte Artikel le/la/les.',
  },
  {
    promptDe: 'Am Samstag gehen wir ins Kino.',
    tokens: ['Samedi,', 'nous', 'allons', 'au', 'cinéma.'],
    answer: 'Samedi, nous allons au cinéma.',
    grammarNote: 'à + le cinéma wird zu „au cinéma“.',
  },
  {
    promptDe: 'Entschuldigung, wo ist bitte die Bäckerei?',
    tokens: ['Excusez-moi,', 'où est', 'la boulangerie,', "s'il vous plaît ?"],
    answer: "Excusez-moi, où est la boulangerie, s'il vous plaît ?",
    grammarNote: '„où“ (mit Accent) fragt nach dem Ort.',
  },
];

// ======================== GAME 3: BLITZ-PAARE ========================
interface PairEntry {
  id: string;
  fr: string;
  de: string;
}

function buildPairWave(pool: VocabItem[]): {
  frList: PairEntry[];
  deList: PairEntry[];
} {
  const chosen = [...pool]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)
    .map((v) => ({
      id: v.id,
      fr: v.article && !v.french.startsWith(v.article) ? `${v.article} ${v.french}` : v.french,
      de: v.german,
    }));
  return {
    frList: [...chosen].sort(() => Math.random() - 0.5),
    deList: [...chosen].sort(() => Math.random() - 0.5),
  };
}

export const ArcadeHub: React.FC<ArcadeHubProps> = ({
  progress,
  onStartArcadeGame,
  onFinishArcadeGame,
  onNavigateToEarn,
}) => {
  const availableTokens = getAvailableXpTokens(progress);
  const [unitFilter, setUnitFilter] = useState<string>(progress.activeUnitId || 'all');
  const [activeGame, setActiveGame] = useState<ArcadeGameId | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const unitPool = useMemo(() => {
    if (unitFilter === 'all') return VOCAB_ITEMS;
    const filtered = VOCAB_ITEMS.filter((v) => v.unitId === unitFilter);
    return filtered.length >= 8 ? filtered : VOCAB_ITEMS;
  }, [unitFilter]);

  // --- Sprint State ---
  const [sprintTime, setSprintTime] = useState(60);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintStreak, setSprintStreak] = useState(0);
  const [sprintCorrect, setSprintCorrect] = useState(0);
  const [sprintPrompt, setSprintPrompt] = useState<SprintPrompt>(() =>
    buildSprintPrompt(VOCAB_ITEMS)
  );
  const [sprintPicked, setSprintPicked] = useState<string | null>(null);
  const [sprintDone, setSprintDone] = useState<{score: number; bonus: number} | null>(
    null
  );

  // --- Magnet State ---
  const [magnetDeck, setMagnetDeck] = useState<MagnetSentence[]>([]);
  const [magnetIdx, setMagnetIdx] = useState(0);
  const [magnetShuffledTokens, setMagnetShuffledTokens] = useState<string[]>([]);
  const [magnetPicked, setMagnetPicked] = useState<number[]>([]);
  const [magnetLives, setMagnetLives] = useState(3);
  const [magnetScore, setMagnetScore] = useState(0);
  const [magnetFeedback, setMagnetFeedback] = useState<'ok' | 'fail' | null>(null);
  const [magnetDone, setMagnetDone] = useState<{
    won: boolean;
    score: number;
    bonus: number;
  } | null>(null);

  // --- Pairs State ---
  const [pairsWave, setPairsWave] = useState(1);
  const [pairsData, setPairsData] = useState(() => buildPairWave(VOCAB_ITEMS));
  const [selectedFrId, setSelectedFrId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [pairsMistakes, setPairsMistakes] = useState(0);
  const [pairsScore, setPairsScore] = useState(0);
  const [pairsStartTs, setPairsStartTs] = useState<number>(Date.now());
  const [pairsDone, setPairsDone] = useState<{
    score: number;
    seconds: number;
    bonus: number;
  } | null>(null);

  // Timer for Sprint
  useEffect(() => {
    if (activeGame !== 'sprint' || sprintDone) return;
    if (sprintTime <= 0) {
      const bonus = sprintScore >= 120 ? 10 : 0;
      if (bonus > 0) playCorrectSound();
      setSprintDone({score: sprintScore, bonus});
      onFinishArcadeGame('sprint', sprintScore, bonus);
      return;
    }
    const timer = window.setTimeout(() => setSprintTime((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [activeGame, sprintDone, sprintTime, sprintScore, onFinishArcadeGame]);

  const launchGame = (game: GameCatalogItem) => {
    setErrorNotice(null);
    if (availableTokens < game.cost) {
      setErrorNotice(
        `Dir fehlen noch ${game.cost - availableTokens} XP-Tokens für „${game.title}“. Löse kurz 1–2 Vokabeln oder eine Lektion!`
      );
      return;
    }
    const paid = onStartArcadeGame(game.id, game.cost);
    if (!paid) return;

    if (game.id === 'sprint') {
      setSprintTime(60);
      setSprintScore(0);
      setSprintStreak(0);
      setSprintCorrect(0);
      setSprintPicked(null);
      setSprintDone(null);
      setSprintPrompt(buildSprintPrompt(unitPool));
      setActiveGame('sprint');
    } else if (game.id === 'magnet') {
      const pickedDeck = [...MAGNET_BANK].sort(() => Math.random() - 0.5).slice(0, 5);
      setMagnetDeck(pickedDeck);
      setMagnetIdx(0);
      setMagnetShuffledTokens(
        [...pickedDeck[0].tokens].sort(() => Math.random() - 0.5)
      );
      setMagnetPicked([]);
      setMagnetLives(3);
      setMagnetScore(0);
      setMagnetFeedback(null);
      setMagnetDone(null);
      setActiveGame('magnet');
    } else {
      setPairsWave(1);
      setPairsData(buildPairWave(unitPool));
      setSelectedFrId(null);
      setMatchedIds([]);
      setPairsMistakes(0);
      setPairsScore(0);
      setPairsStartTs(Date.now());
      setPairsDone(null);
      setActiveGame('pairs');
    }
  };

  // Sprint answer handler
  const handleSprintPick = (option: string) => {
    if (sprintPicked || sprintDone) return;
    setSprintPicked(option);
    const isRight = option === sprintPrompt.answer;
    if (isRight) {
      playCorrectSound();
      const nextStreak = sprintStreak + 1;
      const mult = nextStreak >= 6 ? 3 : nextStreak >= 3 ? 2 : 1;
      setSprintStreak(nextStreak);
      setSprintCorrect((c) => c + 1);
      setSprintScore((s) => s + 10 * mult);
    } else {
      playWrongSound();
      setSprintStreak(0);
    }

    window.setTimeout(() => {
      setSprintPicked(null);
      setSprintPrompt(buildSprintPrompt(unitPool));
    }, 320);
  };

  // Magnet handlers
  const activeMagnet = magnetDeck[magnetIdx];
  const handleCheckMagnet = () => {
    if (!activeMagnet || magnetFeedback || magnetDone) return;
    const built = magnetPicked.map((i) => magnetShuffledTokens[i]).join(' ');
    if (built === activeMagnet.answer) {
      playCorrectSound();
      speakFrench(activeMagnet.answer);
      const nextScore = magnetScore + 30;
      setMagnetScore(nextScore);
      setMagnetFeedback('ok');
    } else {
      playWrongSound();
      const nextLives = magnetLives - 1;
      setMagnetLives(nextLives);
      setMagnetFeedback('fail');
      if (nextLives <= 0) {
        setMagnetDone({won: false, score: magnetScore, bonus: 0});
        onFinishArcadeGame('magnet', magnetScore, 0);
      }
    }
  };

  const handleNextMagnet = () => {
    if (magnetIdx + 1 < magnetDeck.length) {
      const nextIdx = magnetIdx + 1;
      setMagnetIdx(nextIdx);
      setMagnetShuffledTokens(
        [...magnetDeck[nextIdx].tokens].sort(() => Math.random() - 0.5)
      );
      setMagnetPicked([]);
      setMagnetFeedback(null);
    } else {
      const finalScore = magnetScore + magnetLives * 20;
      const bonus = 15;
      playCorrectSound();
      setMagnetDone({won: true, score: finalScore, bonus});
      onFinishArcadeGame('magnet', finalScore, bonus);
    }
  };

  // Pairs handler
  const handlePickGermanPair = (deId: string) => {
    if (!selectedFrId || pairsDone || matchedIds.includes(deId)) return;
    if (selectedFrId === deId) {
      playCorrectSound();
      const nextMatched = [...matchedIds, deId];
      setMatchedIds(nextMatched);
      setSelectedFrId(null);
      const nextScore = pairsScore + 20;
      setPairsScore(nextScore);

      if (nextMatched.length === pairsData.frList.length) {
        if (pairsWave < 3) {
          window.setTimeout(() => {
            setPairsWave((w) => w + 1);
            setPairsData(buildPairWave(unitPool));
            setMatchedIds([]);
            setSelectedFrId(null);
          }, 350);
        } else {
          const seconds = Math.max(
            1,
            Math.round((Date.now() - pairsStartTs) / 1000)
          );
          const timeBonus = Math.max(0, 60 - seconds);
          const finalScore = nextScore + timeBonus;
          const bonus = pairsMistakes <= 1 ? 10 : 0;
          setPairsDone({score: finalScore, seconds, bonus});
          onFinishArcadeGame('pairs', finalScore, bonus);
        }
      }
    } else {
      playWrongSound();
      setPairsMistakes((m) => m + 1);
      setSelectedFrId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Token Wallet */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">
            Belohnung für deinen Fleiß · Verdiente XP als Spiel-Tokens einsetzen
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Französisch-Spielhalle (XP-Arcade)
          </h1>
          <p className="text-sm text-slate-600">
            Dein Gesamt-Niveau ({progress.xp} XP) bleibt immer erhalten – du setzt hier nur deine verfügbaren XP-Tokens ein!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-left">
            <p className="text-[11px] font-medium text-amber-800 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>Verfügbare XP-Tokens</span>
            </p>
            <p className="font-display text-2xl font-bold text-amber-950 tabular-nums">
              {availableTokens} XP
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-left">
            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-blue-700" />
              <span>Gespielte Runden</span>
            </p>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {progress.arcadeGamesPlayed}
            </p>
          </div>
        </div>
      </div>

      {errorNotice && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
          <p className="font-medium">{errorNotice}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateToEarn('vocab')}
              className="px-3.5 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800"
            >
              Vokabeln üben (+XP)
            </button>
            <button
              type="button"
              onClick={() => onNavigateToEarn('lessons')}
              className="px-3.5 py-2 bg-white border border-amber-300 text-amber-900 text-xs font-semibold rounded-lg hover:bg-amber-100"
            >
              Lektion starten
            </button>
          </div>
        </div>
      )}

      {/* Unit Filter when in Lobby */}
      {!activeGame && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 mr-1">
              Vokabel-Pool für die Spiele:
            </span>
            <button
              type="button"
              onClick={() => setUnitFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                unitFilter === 'all'
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Alle Unités ({VOCAB_ITEMS.length})
            </button>
            {CURRICULUM_UNITS.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setUnitFilter(u.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  unitFilter === u.id
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {u.number}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {GAME_CATALOG.map((game) => {
              const best = progress.arcadeHighScores[game.id] ?? 0;
              const canAfford = availableTokens >= game.cost;
              return (
                <div
                  key={game.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-blue-700">
                        {game.badgeLabel}
                      </span>
                      <span className="font-mono font-bold text-amber-800">
                        {game.cost} XP-Tokens
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-5 h-5" />
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
                        {game.title}
                      </h2>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {game.subtitle}
                    </p>

                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                      {game.rewardRule}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Dein Rekord:</span>
                      <strong className="font-mono text-slate-900 tabular-nums">
                        {best > 0 ? `${best} Punkte` : 'Noch kein Rekord'}
                      </strong>
                    </div>

                    <button
                      type="button"
                      onClick={() => launchGame(game)}
                      className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors ${
                        canAfford
                          ? 'bg-blue-700 text-white hover:bg-blue-800'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Play className="w-4 h-4" />
                      <span>Spielen ({game.cost} XP einsetzen)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================== ACTIVE GAME 1: WORT-SPRINT ======================== */}
      {activeGame === 'sprint' && (
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-4">
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums ${
                  sprintTime <= 10 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                <Timer className="w-5 h-5" />
                {sprintTime}s
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-700 tabular-nums">
                <Flame className="w-4 h-4" />
                Kombo {sprintStreak}× (×{sprintStreak >= 6 ? 3 : sprintStreak >= 3 ? 2 : 1})
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-bold text-blue-700 tabular-nums">
                {sprintScore} Pkt.
              </span>
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Beenden
              </button>
            </div>
          </div>

          {!sprintDone ? (
            <div className="space-y-6">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-2">
                <p className="text-xs text-slate-500">Wähle schnell die passende Übersetzung!</p>
                <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                  {sprintPrompt.promptLabel}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sprintPrompt.options.map((opt) => {
                  let cls =
                    'bg-white border-slate-200 text-slate-900 hover:border-blue-600';
                  if (sprintPicked) {
                    if (opt === sprintPrompt.answer) {
                      cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    } else if (opt === sprintPicked) {
                      cls = 'bg-rose-50 border-rose-400 text-rose-900';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={sprintPicked !== null}
                      onClick={() => handleSprintPick(opt)}
                      className={`p-4 text-left text-base font-medium border rounded-xl transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Zeit abgelaufen! {sprintDone.score} Punkte
              </h2>
              <p className="text-sm text-slate-600">
                Du hast <strong>{sprintCorrect}</strong> Wörter in 60 Sekunden richtig getroffen!
                {sprintDone.bonus > 0 && (
                  <strong className="text-emerald-700">
                    {' '}
                    Gewinn: +{sprintDone.bonus} Bonus-Tokens zurück!
                  </strong>
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => launchGame(GAME_CATALOG[0])}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
                >
                  <Zap className="w-4 h-4" />
                  <span>Nochmal spielen (15 XP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGame(null)}
                  className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
                >
                  Zur Spielhalle
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================== ACTIVE GAME 2: SATZ-MAGNET ======================== */}
      {activeGame === 'magnet' && (
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1" aria-label={`${magnetLives} Leben`}>
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-5 h-5 ${
                      i < magnetLives
                        ? 'text-rose-600 fill-rose-600'
                        : 'text-slate-300'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-mono text-slate-500">
                Satz {magnetIdx + 1} / {magnetDeck.length}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-bold text-blue-700 tabular-nums">
                {magnetScore} Pkt.
              </span>
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Zurück
              </button>
            </div>
          </div>

          {!magnetDone && activeMagnet ? (
            <div className="space-y-5">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Setze den Satz richtig zusammen:</p>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  „{activeMagnet.promptDe}“
                </h2>
              </div>

              <div className="min-h-[68px] p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center gap-2">
                {magnetPicked.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Klicke unten auf die Wortbausteine...
                  </span>
                ) : (
                  magnetPicked.map((tokIdx, pos) => (
                    <button
                      key={`${tokIdx}-${pos}`}
                      type="button"
                      disabled={magnetFeedback !== null}
                      onClick={() =>
                        setMagnetPicked((prev) => prev.filter((_, i) => i !== pos))
                      }
                      className="px-3 py-1.5 text-sm font-medium bg-white border border-blue-300 text-blue-900 rounded-md hover:bg-blue-50"
                    >
                      {magnetShuffledTokens[tokIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {magnetShuffledTokens.map((tok, idx) => {
                  const used = magnetPicked.includes(idx);
                  return (
                    <button
                      key={`${tok}-${idx}`}
                      type="button"
                      disabled={used || magnetFeedback !== null}
                      onClick={() => setMagnetPicked((prev) => [...prev, idx])}
                      className={`px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors ${
                        used
                          ? 'bg-slate-100 border-slate-200 text-slate-300'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-blue-600 hover:bg-blue-50'
                      }`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>

              {magnetFeedback && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    magnetFeedback === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {magnetFeedback === 'ok'
                        ? 'Perfekt! (+30 Punkte)'
                        : `Nicht ganz! Richtig wäre: ${activeMagnet.answer}`}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakFrench(activeMagnet.answer)}
                      className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hören</span>
                    </button>
                  </div>
                  <p className="text-xs">{activeMagnet.grammarNote}</p>
                  <button
                    type="button"
                    onClick={handleNextMagnet}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                  >
                    {magnetIdx + 1 < magnetDeck.length
                      ? 'Nächster Satz'
                      : 'Runde abschließen'}
                  </button>
                </div>
              )}

              {!magnetFeedback && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={magnetPicked.length !== magnetShuffledTokens.length}
                    onClick={handleCheckMagnet}
                    className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40"
                  >
                    Prüfen
                  </button>
                  <button
                    type="button"
                    disabled={magnetPicked.length === 0}
                    onClick={() => setMagnetPicked([])}
                    className="px-3.5 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Leeren</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            magnetDone && (
              <div className="text-center space-y-4 py-4">
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  {magnetDone.won
                    ? `Geschafft! ${magnetDone.score} Punkte`
                    : `Alle Leben aufgebraucht! ${magnetDone.score} Punkte`}
                </h2>
                <p className="text-sm text-slate-600">
                  {magnetDone.won
                    ? `Stark! Du bekommst +${magnetDone.bonus} Bonus-Tokens zurück!`
                    : 'Beim nächsten Versuch klappt der Satzbau bestimmt!'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => launchGame(GAME_CATALOG[1])}
                    className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800"
                  >
                    Nochmal spielen (20 XP)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGame(null)}
                    className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
                  >
                    Zur Spielhalle
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* ======================== ACTIVE GAME 3: BLITZ-PAARE ======================== */}
      {activeGame === 'pairs' && (
        <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono font-semibold text-blue-700">
                Welle {pairsWave} / 3
              </span>
              <span className="text-slate-600 tabular-nums">
                Fehler: <strong className="text-slate-900">{pairsMistakes}</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-bold text-blue-700 tabular-nums">
                {pairsScore} Pkt.
              </span>
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Zurück
              </button>
            </div>
          </div>

          {!pairsDone ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Tippe zuerst ein französisches Wort links, dann die passende deutsche Bedeutung rechts.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  {pairsData.frList.map((item) => {
                    const matched = matchedIds.includes(item.id);
                    const picked = selectedFrId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={matched}
                        onClick={() => {
                          setSelectedFrId(item.id);
                          speakFrench(item.fr);
                        }}
                        className={`w-full p-3.5 text-left text-sm font-semibold rounded-xl border transition-colors ${
                          matched
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 opacity-50'
                            : picked
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-200 text-slate-900 hover:border-blue-500'
                        }`}
                      >
                        {item.fr}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {pairsData.deList.map((item) => {
                    const matched = matchedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={matched || !selectedFrId}
                        onClick={() => handlePickGermanPair(item.id)}
                        className={`w-full p-3.5 text-left text-sm font-medium rounded-xl border transition-colors ${
                          matched
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 opacity-50'
                            : selectedFrId
                              ? 'bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {item.de}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Alle 3 Wellen gelöst! {pairsDone.score} Punkte
              </h2>
              <p className="text-sm text-slate-600">
                Zeit: <strong>{pairsDone.seconds} Sekunden</strong> · Fehler:{' '}
                <strong>{pairsMistakes}</strong>
                {pairsDone.bonus > 0 && (
                  <strong className="text-emerald-700">
                    {' '}
                    (+{pairsDone.bonus} Bonus-Tokens gewonnen!)
                  </strong>
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => launchGame(GAME_CATALOG[2])}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800"
                >
                  Nochmal spielen (15 XP)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGame(null)}
                  className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
                >
                  Zur Spielhalle
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
