// Copied verbatim from LoomSeed (src/techniques/types.ts). Keep in step with LoomSeed so originals match.
// A technique is one generator plus the dials, choices and starting points
// that drive it. Params are a flat bag of numbers, strings and booleans.
export type ParamValue = number | string | boolean;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Params = Record<string, any>;

export interface Dial {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  fmt: (n: number) => string;
}
export interface Choice {
  key: string;
  label: string;
  def: string;
  opts: [string, string][];
}
export interface Toggle {
  key: string;
  label: string;
  def: boolean;
}
export interface Preset {
  label: string;
  v: Params;
}
export interface GenResult {
  field: Float32Array;
  note: string;
}
export interface Technique {
  id: BoardId;
  num: number;
  title: string;
  heavy: boolean;
  seed: number;
  blurb: string;
  palette: string;
  px: { def: number; min: number; max: number; step: number };
  presets: Preset[];
  choices: Choice[];
  toggles: Toggle[];
  dials: Dial[];
  generate: (P: Params, W: number, H: number, seed: number) => GenResult;
}
export type BoardId = 'julia' | 'voronoi' | 'rd' | 'flow';
