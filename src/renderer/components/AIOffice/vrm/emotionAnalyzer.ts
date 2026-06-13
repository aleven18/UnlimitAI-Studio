// ─── Types ────────────────────────────────────────────────────────

export interface EmotionResult {
  /** VRM 1.0 expression name: 'happy' | 'angry' | 'sad' | 'surprised' | 'relaxed' | 'neutral' */
  expression: string
  /** Expression weight 0‥1 */
  intensity: number
  /** How confident the analyser is about the match 0‥1 */
  confidence: number
}

// ─── Keyword → emotion mapping ────────────────────────────────────

interface EmotionRule {
  expression: string
  /** Min intensity for this rule */
  intensityMin: number
  /** Max intensity for this rule */
  intensityMax: number
  /** Base confidence when a keyword is found */
  confidence: number
  keywords: string[]
}

const EMOTION_RULES: EmotionRule[] = [
  {
    expression: 'happy',
    intensityMin: 0.6,
    intensityMax: 0.9,
    confidence: 0.85,
    keywords: ['开心', '高兴', '笑', '好的', '太好了', '恭喜', '棒', '完美', '哈哈', '不错', '喜欢', '赞']
  },
  {
    expression: 'sad',
    intensityMin: 0.5,
    intensityMax: 0.7,
    confidence: 0.7,
    keywords: ['担心', '注意', '小心', '异常', '可惜', '遗憾', '难过']
  },
  {
    expression: 'surprised',
    intensityMin: 0.5,
    intensityMax: 0.7,
    confidence: 0.7,
    keywords: ['危险', '紧急', '突然', '惊讶', '没想到', '居然']
  },
  {
    // 'serious' is not a VRM 1.0 expression — use 'angry' as substitute
    expression: 'angry',
    intensityMin: 0.4,
    intensityMax: 0.6,
    confidence: 0.6,
    keywords: ['重要', '必须', '一定', '务必', '关键', '严肃']
  },
  {
    expression: 'relaxed',
    intensityMin: 0.3,
    intensityMax: 0.5,
    confidence: 0.5,
    keywords: ['建议', '可以', '也许', '可能', '或者', '大概', '试试']
  }
]

// ─── Helpers ──────────────────────────────────────────────────────

/** Simple deterministic pseudo-random in 0‥1 from a string. */
function hashRatio(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0
  }
  return (Math.abs(hash) % 1000) / 1000
}

// ─── Public API ───────────────────────────────────────────────────

/**
 * Analyse a piece of AI-reply text and return the most fitting VRM
 * expression together with an intensity weight and confidence score.
 *
 * @param text - The AI response text (Chinese).
 * @returns An {@link EmotionResult} describing the dominant emotion.
 */
export function analyzeEmotion(text: string): EmotionResult {
  const defaultResult: EmotionResult = {
    expression: 'neutral',
    intensity: 0.5,
    confidence: 0.3
  }

  if (!text || text.trim().length === 0) return defaultResult

  let bestMatch: { rule: EmotionRule; matchCount: number } | null = null

  for (const rule of EMOTION_RULES) {
    let matchCount = 0
    for (const keyword of rule.keywords) {
      if (text.includes(keyword)) matchCount++
    }
    if (matchCount > 0 && (!bestMatch || matchCount > bestMatch.matchCount)) {
      bestMatch = { rule, matchCount }
    }
  }

  if (!bestMatch) return defaultResult

  const { rule } = bestMatch
  // Vary intensity within the rule's range based on text hash so repeated
  // messages with the same keyword don't all look identical.
  const ratio = hashRatio(text)
  const intensity = rule.intensityMin + (rule.intensityMax - rule.intensityMin) * ratio

  return {
    expression: rule.expression,
    intensity: Math.min(1, Math.max(0, intensity)),
    confidence: rule.confidence
  }
}
