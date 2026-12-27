import { NO_THUMB } from '../data/curation';
import { BAD_PHOTO } from '../data/photo_focus';
import { HAS_PHOTO } from '../data/photo_ids';
import type { Recipe } from './types';

/** se vede mâncarea în farfurie? (poza noastră, a ta sau imaginea video-ului) */
export const hasPicture = (r: Recipe): boolean =>
  !!r.photo || (HAS_PHOTO.has(r.id) && !BAD_PHOTO.has(r.id)) || (!!r.video && !NO_THUMB.has(r.id));
