// Tip text and minimal-pair drills, keyed by the tip_id the backend sends.
// The backend only sends the id; all the words live here (see CLAUDE.md).

export interface Tip {
  /** The sound being trained, in IPA. */
  sound: string;
  title: string;
  /** Why Spanish speakers make this swap. */
  why: string;
  /** How to make the sound. */
  how: string;
  /** Minimal pairs: [what it turns into, what we want]. */
  pairs: [string, string][];
}

export const TIPS: Record<string, Tip> = {
  th_voiced: {
    sound: "ð",
    title: 'The buzzing "th" in "this"',
    why: 'Spanish has a soft "th"-like sound in words like "nada", but never at the start of a word, so English "this" tends to come out as "dis".',
    how: "Put the tip of your tongue lightly between your teeth and hum as the air flows over it. You should feel a buzz on your tongue. Keep it smooth: you can hold it for as long as you like.",
    pairs: [["dare", "there"], ["dough", "though"], ["den", "then"]],
  },
  th_voiceless: {
    sound: "θ",
    title: 'The quiet "th" in "think"',
    why: 'Latin American Spanish has no "th" sound, so the nearest sounds, "t" or "s", step in: "tink" or "sink".',
    how: 'Same tongue position as "this", but whisper it: no voice, just air sliding over the tongue. Let it last a moment instead of popping like a "t".',
    pairs: [["tree", "three"], ["sink", "think"], ["tin", "thin"]],
  },
  short_i: {
    sound: "ɪ",
    title: 'The short "i" in "ship"',
    why: 'Spanish has one "i" sound, close to English "ee". So "ship" and "sheep" sound the same.',
    how: 'Keep it short and relaxed. Drop your jaw a little and don\'t stretch your lips into a smile. Just a quick "ih".',
    pairs: [["sheep", "ship"], ["leave", "live"], ["seat", "sit"]],
  },
  sh_vs_ch: {
    sound: "ʃ",
    title: 'The smooth "sh" in "share"',
    why: 'Most Spanish has "ch" but no "sh", so "share" tends to come out as "chair".',
    how: 'Push your lips forward and let one long "shhh" flow, like asking for quiet. "Ch" starts with a stop; for "sh" the air never stops.',
    pairs: [["chair", "share"], ["chop", "shop"], ["watch", "wash"]],
  },
  v_vs_b: {
    sound: "v",
    title: 'The "v" in "vote"',
    why: 'In Spanish, "b" and "v" are pronounced the same way, so "vote" and "boat" can sound alike.',
    how: "Rest your top teeth gently on your bottom lip and push air through with your voice on. It should buzz and tickle your lip. Your lips never touch each other.",
    pairs: [["boat", "vote"], ["berry", "very"], ["ban", "van"]],
  },
  z_vs_s: {
    sound: "z",
    title: 'The buzzing "z" in "zoo"',
    why: 'Spanish writes "z" but says it like "s" (or "th" in Spain), so the buzz goes missing.',
    how: 'Make a long "sss", then turn your voice on without moving your tongue. Put a hand on your throat: you should feel it buzz for "z".',
    pairs: [["sue", "zoo"], ["sip", "zip"], ["ice", "eyes"]],
  },
  j_vs_y: {
    sound: "dʒ",
    title: 'The "j" in "jet"',
    why: 'Spanish "y" and "ll" can sound like English "j" or "y", so "jet" and "yet" get mixed up.',
    how: 'Start with your tongue pressed behind your top teeth, as for "d", then release it into "zh". It\'s a quick stop then a buzz: d + zh.',
    pairs: [["yet", "jet"], ["yob", "job"], ["yam", "jam"]],
  },
  s_cluster_e: {
    sound: "s",
    title: 'No "e" before "s"',
    why: 'Spanish words never start with "s" plus another consonant ("escuela", "España"), so an "e" sneaks in: "eschool".',
    how: 'Start straight on the hiss. Make a long "sss" first, then slide into the rest: "sss-chool". Nothing comes before the "s".',
    pairs: [["eschool", "school"], ["espeak", "speak"], ["estar", "star"]],
  },
};

export function getTip(tipId: string | null): Tip | undefined {
  return tipId ? TIPS[tipId] : undefined;
}
