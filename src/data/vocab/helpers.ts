import {GenderCode, VocabItem} from '../../types/learning';

/**
 * Compact tuple format matching the official Cornelsen À plus! 1 Vokabelliste:
 * [id, subsection, article, french, gender, wordType, german, exampleFr, exampleDe, contextGapFr?, contextAnswer?]
 */
export type CompactVocabTuple = [
  id: string,
  subsection: string,
  article: string | undefined,
  french: string,
  gender: GenderCode,
  wordType: string,
  german: string,
  exampleFr: string,
  exampleDe: string,
  contextGapFr?: string,
  contextAnswer?: string,
];

export function buildVocabList(
  unitId: string,
  rows: CompactVocabTuple[]
): VocabItem[] {
  return rows.map(
    ([
      id,
      subsection,
      article,
      french,
      gender,
      wordType,
      german,
      exampleFr,
      exampleDe,
      contextGapFr,
      contextAnswer,
    ]) => ({
      id,
      unitId,
      subsection,
      article,
      french,
      gender,
      wordType,
      german,
      phoneticHint: '',
      exampleFr,
      exampleDe,
      contextGapFr,
      contextAnswer,
    })
  );
}

export function formatVocabFrench(item: VocabItem): string {
  if (!item.article) return item.french;
  const art = item.article.trim();
  const fr = item.french.trim();
  const frLower = fr.toLowerCase();
  if (
    frLower.startsWith(`${art.toLowerCase()} `) ||
    (art.endsWith("'") &&
      (frLower.startsWith(art.toLowerCase()) || frLower.startsWith('l’')))
  ) {
    return fr;
  }
  return art.endsWith("'") ? `${art}${fr}` : `${art} ${fr}`;
}

