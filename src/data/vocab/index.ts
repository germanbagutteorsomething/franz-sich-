import {VocabItem} from '../../types/learning';
import {VOCAB_CPART} from './cpart';
import {VOCAB_U1} from './u1';
import {VOCAB_U2} from './u2';
import {VOCAB_U3} from './u3';
import {VOCAB_U4} from './u4';
import {VOCAB_U5} from './u5';

export const ALL_TEXTBOOK_VOCAB: VocabItem[] = [
  ...VOCAB_CPART,
  ...VOCAB_U1,
  ...VOCAB_U2,
  ...VOCAB_U3,
  ...VOCAB_U4,
  ...VOCAB_U5,
];
