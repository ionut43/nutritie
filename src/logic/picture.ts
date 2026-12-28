import { HAS_PHOTO } from '../data/photo_ids';
import type { Recipe } from './types';

/** se vede mâncarea în farfurie? (poza noastră sau a ta) */
export const hasPicture = (r: Recipe): boolean => !!r.photo || HAS_PHOTO.has(r.id);
