// A series is one saved LoomSeed recipe: 6 catalogue numbers plus a misprint.
// Shared by the Worker (which reads it from LoomSeed) and the app (which draws it).

export type BoardId = 'julia' | 'voronoi' | 'rd' | 'flow';

export interface Series {
  id: string;            // the LoomSeed recipe id
  name: string;
  board: BoardId;        // which LoomSeed technique draws it
  params: Record<string, number | string | boolean>;
  seed: number;          // the seed Nae saved: No. 1, the original, uses it as is
  colors: string[];      // hex thread colours, in order
  createdAt: string;
  retired?: boolean;     // deleted in LoomSeed: kept for the stamps players own, never drawn again
}

export const KIND: Record<BoardId, string> = {
  flow: 'Flow field',
  julia: 'Julia set',
  voronoi: 'Voronoi',
  rd: 'Reaction-diffusion',
};
