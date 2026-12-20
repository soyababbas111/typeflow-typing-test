import { PracticePassage, TypingMode } from '../types/typing';

const EASY_WORDS_BANK = [
  'time', 'work', 'good', 'make', 'year', 'read', 'hand', 'plan', 'home', 'kind',
  'play', 'move', 'line', 'turn', 'word', 'open', 'mind', 'blue', 'path', 'care',
  'keep', 'calm', 'grow', 'step', 'book', 'road', 'idea', 'note', 'fast', 'warm',
  'safe', 'walk', 'talk', 'learn', 'write', 'focus', 'clean', 'clear', 'light',
  'sound', 'river', 'cloud', 'table', 'chair', 'water', 'paper', 'music', 'green',
  'bread', 'smile', 'quiet', 'morning', 'window', 'garden', 'market', 'travel',
  'friend', 'simple', 'steady', 'bright', 'change', 'helper', 'corner', 'letter',
  'answer', 'better', 'people', 'school', 'family', 'summer', 'winter', 'lesson',
  'story', 'dream', 'build', 'place', 'start', 'early', 'think', 'happy', 'ready',
  'small', 'first', 'still', 'every', 'never', 'often', 'today', 'right', 'along',
  'below', 'under', 'again', 'fresh', 'solid', 'stone', 'plant', 'apple', 'house',
  'field', 'voice', 'ocean', 'trail', 'sleep', 'watch', 'clock', 'reach', 'point',
  'check', 'share', 'close', 'bring', 'carry', 'drive', 'enjoy', 'enter', 'found',
  'given', 'group', 'heart', 'known', 'large', 'later', 'level', 'local', 'lunch',
  'model', 'month', 'night', 'north', 'order', 'other', 'party', 'piece', 'press',
  'price', 'prove', 'round', 'serve', 'short', 'shown', 'since', 'south', 'space',
  'speak', 'spend', 'stand', 'state', 'store', 'study', 'thank', 'thing', 'three',
  'touch', 'trade', 'train', 'truth', 'value', 'visit', 'whole', 'world', 'young',
];

const QUOTES_PASSAGES = [
  'Consistent daily practice builds lasting fluency far more reliably than occasional bursts of intense effort. Focus on striking each key cleanly and accurately first; speed naturally follows once your fingers learn the rhythm of common patterns.',
  'Good tools stay quietly out of the way so your attention remains completely on the craft in front of you. When you remove visual clutter and chase steady clarity, even complex work starts to feel measured and calm.',
  'Ocean currents carry warm water from the equator toward colder latitudes, quietly regulating climates across entire continents. What appears on the surface as simple motion often reflects deep, balanced systems operating out of sight.',
  'Progress rarely arrives in one dramatic leap. More often it shows up as small improvements repeated patiently until yesterday’s challenge feels ordinary. Keep your shoulders relaxed, breathe evenly, and let each sentence flow forward.',
  'Reading widely sharpens the way we think, while writing carefully sharpens the way we communicate. Together they form a feedback loop where clear ideas turn into precise language and precise language sparks better questions.',
  'Great design is rarely about adding another feature or filling every corner of the screen. True polish comes from deciding what belongs, giving important details room to breathe, and making every interaction feel dependable and honest.',
  'Early astronomers mapped the night sky without telescopes or digital sensors, relying solely on careful observation, geometry, and patience. Their notebooks prove that disciplined measurement can unlock remarkable understanding.',
  'Momentum begins the moment you start moving, not the moment everything feels completely ready. Take a small step, notice what works, adjust your posture and pacing, and stay committed to steady accuracy all the way to the finish.',
];

const SYMBOLS_PASSAGES = [
  'Order #4829-B: qty=12 @ $24.50/unit -> subtotal = $294.00; tax (8.25%) = $24.26; total = $318.26! Confirm via billing@example.org before 17:30.',
  'Formula check: (a + b)^2 = a^2 + 2*a*b + b^2; area = pi * r^2 where pi ~= 3.14159; delta = (x2 - x1) / (y2 - y1) * 100%.',
  'Config flags: --port=3000 --host=127.0.0.1 --max-retries=5 --timeout=2500ms [mode: strict | cache: true & gzip: 9].',
  'Inventory log [2026-12-18]: SKU_041 (19.5%), SKU_108 ($47.99), SKU_229 (+14 / -3), SKU_376 {pass: 98.4%, fail: 1.6%}.',
  'Range expressions: 0..9, 10 <= n <= 255, ratio = 3:4 (0.75), hash = #1E293B, path = /usr/local/bin/node_v22.14.0.',
  'Invoice summary: 4 x $18.75 + 2 x $42.00 - $15.00 (promo: SAVE-15%) = $144.00! Ref: [TXN-9041-KZ] & status=PAID.',
];

const CODE_SNIPPETS: Array<{ language: string; code: string }> = [
  {
    language: 'HTML',
    code: `<section class="card" data-status="ready">
  <h2>Daily Summary</h2>
  <p>Completed <strong>12</strong> sessions at 98.4% accuracy.</p>
  <button type="button" aria-label="Start new test">
    Begin Session
  </button>
</section>`,
  },
  {
    language: 'CSS',
    code: `.typing-panel {
  display: grid;
  gap: 1.25rem;
  padding: 24px 28px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle);
  background: var(--surface-card);
  transition: transform 180ms ease;
}`,
  },
  {
    language: 'Python',
    code: `def calculate_wpm(correct_chars, incorrect_chars, seconds):
    if seconds <= 0:
        return 0.0
    minutes = seconds / 60.0
    net_words = (correct_chars - incorrect_chars) / 5.0
    return max(0.0, round(net_words / minutes, 1))

scores = [calculate_wpm(310, 4, 60), calculate_wpm(420, 6, 90)]
print(f"Best score: {max(scores)} WPM")`,
  },
  {
    language: 'Python',
    code: `def filter_records(items, min_accuracy=95.0):
    results = []
    for item in items:
        if item["accuracy"] >= min_accuracy:
            results.append({
                "mode": item["mode"],
                "wpm": item["net_wpm"],
            })
    return sorted(results, key=lambda r: r["wpm"], reverse=True)`,
  },
  {
    language: 'HTML',
    code: `<form id="custom-text-form" novalidate>
  <label for="passage">Practice Passage</label>
  <textarea id="passage" rows="4" required></textarea>
  <div class="actions">
    <button type="reset">Clear</button>
    <button type="submit">Use Custom Text</button>
  </div>
</form>`,
  },
  {
    language: 'CSS',
    code: `@media (prefers-reduced-motion: reduce) {
  .caret,
  .modal-panel {
    animation: none;
    transition: none;
  }
}

.metric-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}`,
  },
];

function pickRandom<T>(arr: T[], previous?: T): T {
  if (arr.length <= 1) return arr[0];
  let candidate = arr[Math.floor(Math.random() * arr.length)];
  if (previous !== undefined && candidate === previous) {
    const idx = arr.indexOf(previous);
    candidate = arr[(idx + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length];
  }
  return candidate;
}

function generateEasyWordsText(wordCount: number): string {
  const words: string[] = [];
  let lastWord = '';
  for (let i = 0; i < wordCount; i++) {
    let next = EASY_WORDS_BANK[Math.floor(Math.random() * EASY_WORDS_BANK.length)];
    if (next === lastWord) {
      next = EASY_WORDS_BANK[(EASY_WORDS_BANK.indexOf(next) + 7) % EASY_WORDS_BANK.length];
    }
    words.push(next);
    lastWord = next;
  }
  // Group gently into natural short sentences for pleasant reading cadence
  const sentences: string[] = [];
  let i = 0;
  while (i < words.length) {
    const len = Math.min(words.length - i, 7 + Math.floor(Math.random() * 5));
    const slice = words.slice(i, i + len);
    slice[0] = slice[0][0].toUpperCase() + slice[0].slice(1);
    sentences.push(`${slice.join(' ')}.`);
    i += len;
  }
  return sentences.join(' ');
}

export interface GeneratedPractice {
  text: string;
  subtitle: string;
}

export function generatePracticeText(
  mode: TypingMode,
  customText: string,
  previousText?: string,
  durationSeconds = 60,
  extraPassages: PracticePassage[] = [],
): GeneratedPractice {
  if (mode === 'custom') {
    const cleaned = customText.replace(/\r\n/g, '\n');
    return {
      text: cleaned,
      subtitle: 'Custom plain-text passage',
    };
  }

  const matchingCloud = extraPassages.filter((p) => p.active && p.mode === mode);

  if (mode === 'easy') {
    if (matchingCloud.length > 0 && Math.random() < 0.4) {
      const chosen = pickRandom(matchingCloud, matchingCloud.find((p) => p.content === previousText));
      return { text: chosen.content, subtitle: chosen.label };
    }
    const targetWordCount = durationSeconds >= 180 ? 85 : durationSeconds >= 120 ? 60 : 42;
    let candidate = generateEasyWordsText(targetWordCount);
    if (candidate === previousText) {
      candidate = generateEasyWordsText(targetWordCount);
    }
    return {
      text: candidate,
      subtitle: 'Everyday English words',
    };
  }

  if (mode === 'quotes') {
    const combined = [
      ...QUOTES_PASSAGES.map((c) => ({ text: c, subtitle: 'Curated quote & paragraph' })),
      ...matchingCloud.map((p) => ({ text: p.content, subtitle: p.label })),
    ];
    const chosen = pickRandom(combined, combined.find((c) => c.text === previousText));
    return chosen;
  }

  if (mode === 'symbols') {
    const combined = [
      ...SYMBOLS_PASSAGES.map((c) => ({ text: c, subtitle: 'Numbers, operators & punctuation' })),
      ...matchingCloud.map((p) => ({ text: p.content, subtitle: p.label })),
    ];
    const chosen = pickRandom(combined, combined.find((c) => c.text === previousText));
    return chosen;
  }

  // Coding mode
  const combinedCode = [
    ...CODE_SNIPPETS.map((s) => ({ text: s.code, subtitle: `${s.language} snippet` })),
    ...matchingCloud.map((p) => ({ text: p.content, subtitle: `${p.label} snippet` })),
  ];
  const chosen = pickRandom(combinedCode, combinedCode.find((c) => c.text === previousText));
  return chosen;
}
