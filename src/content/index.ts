import { z } from 'zod';
import { BlueprintList, type Blueprint } from '../systems/buildJob';
import { ErrandList, type Errand } from '../systems/errands';
import { MinigameList, type MinigameDef } from '../systems/minigames';
import { MissionList, type Mission } from '../systems/missions';
import { ShopList, type ShopItem } from '../systems/shop';
import blueprintsRaw from './blueprints.json';
import errandsRaw from './errands.json';
import minigamesRaw from './minigames.json';
import missionsRaw from './missions.json';
import shopRaw from './shop.json';
import voiceCastRaw from './voiceCast.json';
import voiceRaw from './voice.json';

export const VoiceLines = z.record(z.string(), z.string().min(1));
export type VoiceLines = z.infer<typeof VoiceLines>;

export const SpeakerRoleSchema = z.enum([
  'narrator',
  'copChief',
  'fireChief',
  'foreman',
  'robber',
  'mayor',
  'shopkeeper',
  'townsperson',
  'pastor',
  'animal',
]);
export const VoiceCast = z.object({
  roles: z.record(
    SpeakerRoleSchema,
    z.object({
      label: z.string().min(1),
      chirp3: z.string().min(1),
      neural2: z.string().min(1),
      speakingRate: z.number().positive(),
    }),
  ),
  lines: z.record(z.string(), SpeakerRoleSchema),
});
export type VoiceCast = z.infer<typeof VoiceCast>;

export interface Content {
  missions: Mission[];
  errands: Errand[];
  minigames: MinigameDef[];
  shop: ShopItem[];
  voice: VoiceLines;
  voiceCast: VoiceCast;
  /** Build It! pictures, one per build spot (spec 008). */
  blueprints: Blueprint[];
}

function parse<T>(name: string, schema: z.ZodType<T>, raw: unknown): T {
  const r = schema.safeParse(raw);
  if (!r.success) {
    throw new Error(
      `Invalid ${name}:\n${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n')}`,
    );
  }
  return r.data;
}

/** Load and validate all JSON content (throws a readable error on broken content). */
export function loadContent(): Content {
  return {
    missions: parse('missions.json', MissionList, missionsRaw),
    errands: parse('errands.json', ErrandList, errandsRaw),
    minigames: parse('minigames.json', MinigameList, minigamesRaw),
    shop: parse('shop.json', ShopList, shopRaw),
    voice: parse('voice.json', VoiceLines, voiceRaw),
    voiceCast: parse('voiceCast.json', VoiceCast, voiceCastRaw),
    blueprints: parse('blueprints.json', BlueprintList, blueprintsRaw),
  };
}
