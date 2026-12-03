import {LessonDefinition} from '../types/learning';
import {LESSONS_CPART} from './lessons/cpart';
import {LESSONS_U1} from './lessons/u1';
import {LESSONS_U2} from './lessons/u2';
import {LESSONS_U3} from './lessons/u3';
import {LESSONS_U4} from './lessons/u4';
import {LESSONS_U5} from './lessons/u5';

export const LESSONS: LessonDefinition[] = [
  ...LESSONS_CPART,
  ...LESSONS_U1,
  ...LESSONS_U2,
  ...LESSONS_U3,
  ...LESSONS_U4,
  ...LESSONS_U5,
];
