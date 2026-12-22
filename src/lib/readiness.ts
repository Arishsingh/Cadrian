import signals from "./signals.json";

/** What a company shows in public: its website, and the domain records that prove it registered with a tool. Collected on 23 December 2026. */
export type Signals = {
  /** False when the website couldn't be read, so only the domain records count. */
  read: boolean;
  aiTools: string[];
  /** How often the home page talks about AI. */
  mentions: number;
  /** The website has its own page about AI. */
  aiPage: boolean;
  cloud: string[];
  mail: string;
  work: string[];
  dev: string[];
  safety: string[];
  /** The website offers an API or a page for developers. */
  api: boolean;
  hsts: boolean;
};

const upTo = (max: number, value: number) => Math.min(max, value);

/** Two scores from 0 to 100. The page explains the same points, so change both together. */
export function score(s: Signals) {
  const ai = [0, 25, 40, 50][upTo(3, s.aiTools.length)] + upTo(30, Math.round(9 * Math.log2(1 + s.mentions))) + (s.aiPage ? 20 : 0);
  const tech =
    (s.cloud.length > 0 ? 20 : 0) + (s.mail ? 15 : 0) + upTo(30, s.work.length * 5) + upTo(20, s.dev.length * 5 + (s.api ? 10 : 0)) + upTo(15, s.safety.length * 5 + (s.hsts ? 5 : 0));
  return { ai, tech };
}

export const signalsOf = (id: string) => (signals as Record<string, Signals>)[id];
