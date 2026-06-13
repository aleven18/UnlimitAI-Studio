import type { HealthData } from '@renderer/components/AIOffice/HealthPanel'

// ─── Types ──────────────────────────────────────────────────

export interface Recipe {
  id: number
  name: string
  calories: number
  prep_time: number
  cook_time: number
  difficulty: 'easy' | 'medium' | 'hard'
  tags: string[]
  cuisine: string
  image?: string
  ingredients?: Ingredient[]
  steps?: string[]
}

export interface Ingredient {
  name: string
  amount: string
  category: string
}

export interface DailyPlan {
  breakfast: Recipe
  lunch: Recipe
  dinner: Recipe
  totalCalories: number
}

export interface ShoppingItem {
  name: string
  amount: string
  category: string
  checked: boolean
}

export interface NutritionSuggestion {
  text: string
  type: 'info' | 'warning' | 'success'
}

// ─── API base ───────────────────────────────────────────────

const API_BASE = 'http://localhost:8100/api/v1/nutrition'

// ─── Mock data ──────────────────────────────────────────────

const MOCK_RECIPES: Recipe[] = [
  {
    id: 1,
    name: '西红柿炒鸡蛋',
    calories: 180,
    prep_time: 5,
    cook_time: 10,
    difficulty: 'easy',
    tags: ['快手菜', '家常'],
    cuisine: 'chinese',
    ingredients: [
      { name: '西红柿', amount: '2个', category: '蔬菜' },
      { name: '鸡蛋', amount: '3个', category: '蛋奶' },
      { name: '盐', amount: '适量', category: '调味品' },
      { name: '糖', amount: '少许', category: '调味品' }
    ],
    steps: [
      '西红柿切块，鸡蛋打散',
      '热锅倒油，倒入蛋液炒散盛出',
      '锅中加油，放入西红柿翻炒出汁',
      '倒入鸡蛋翻炒均匀，加盐糖调味即可'
    ]
  },
  {
    id: 2,
    name: '清蒸鲈鱼',
    calories: 220,
    prep_time: 10,
    cook_time: 15,
    difficulty: 'easy',
    tags: ['清淡', '高蛋白'],
    cuisine: 'chinese',
    ingredients: [
      { name: '鲈鱼', amount: '1条', category: '海鲜' },
      { name: '葱姜', amount: '适量', category: '蔬菜' },
      { name: '蒸鱼豉油', amount: '2勺', category: '调味品' },
      { name: '料酒', amount: '1勺', category: '调味品' }
    ],
    steps: [
      '鲈鱼去鳞去内脏，洗净划刀',
      '鱼身抹料酒，放葱姜腌10分钟',
      '水开后大火蒸8-10分钟',
      '淋上蒸鱼豉油，浇热油即可'
    ]
  },
  {
    id: 3,
    name: '鸡胸肉沙拉',
    calories: 280,
    prep_time: 10,
    cook_time: 15,
    difficulty: 'easy',
    tags: ['低脂', '高蛋白', '减脂'],
    cuisine: 'western',
    ingredients: [
      { name: '鸡胸肉', amount: '200g', category: '肉类' },
      { name: '生菜', amount: '100g', category: '蔬菜' },
      { name: '小番茄', amount: '6个', category: '蔬菜' },
      { name: '橄榄油', amount: '1勺', category: '调味品' },
      { name: '黑胡椒', amount: '少许', category: '调味品' }
    ],
    steps: [
      '鸡胸肉用盐和黑胡椒腌制',
      '平底锅煎至两面金黄，切片',
      '生菜洗净撕小块，小番茄对半切',
      '摆盘，淋上橄榄油和柠檬汁'
    ]
  },
  {
    id: 4,
    name: '紫薯燕麦粥',
    calories: 150,
    prep_time: 5,
    cook_time: 20,
    difficulty: 'easy',
    tags: ['早餐', '低脂', '高纤维'],
    cuisine: 'chinese',
    ingredients: [
      { name: '紫薯', amount: '1个', category: '蔬菜' },
      { name: '燕麦片', amount: '50g', category: '谷物' },
      { name: '牛奶', amount: '200ml', category: '蛋奶' }
    ],
    steps: ['紫薯去皮切块', '加水煮软后压成泥', '加入燕麦片和牛奶，小火煮5分钟', '搅拌均匀即可']
  },
  {
    id: 5,
    name: '蒜蓉西兰花',
    calories: 95,
    prep_time: 5,
    cook_time: 8,
    difficulty: 'easy',
    tags: ['快手菜', '低脂', '高纤维'],
    cuisine: 'chinese',
    ingredients: [
      { name: '西兰花', amount: '1颗', category: '蔬菜' },
      { name: '大蒜', amount: '3瓣', category: '蔬菜' },
      { name: '盐', amount: '适量', category: '调味品' },
      { name: '蚝油', amount: '1勺', category: '调味品' }
    ],
    steps: ['西兰花切小朵，焯水沥干', '热锅加油，爆香蒜蓉', '倒入西兰花翻炒', '加蚝油和盐调味，出锅']
  },
  {
    id: 6,
    name: '番茄牛腩汤',
    calories: 350,
    prep_time: 15,
    cook_time: 90,
    difficulty: 'medium',
    tags: ['高蛋白', '暖胃'],
    cuisine: 'chinese',
    ingredients: [
      { name: '牛腩', amount: '300g', category: '肉类' },
      { name: '番茄', amount: '3个', category: '蔬菜' },
      { name: '土豆', amount: '1个', category: '蔬菜' },
      { name: '葱姜', amount: '适量', category: '蔬菜' },
      { name: '盐', amount: '适量', category: '调味品' }
    ],
    steps: [
      '牛腩切块焯水去血沫',
      '番茄切块，土豆切块',
      '锅中加油炒番茄出汁',
      '加入牛腩和足量水，大火烧开转小火炖1.5小时',
      '加入土豆继续炖20分钟，调味出锅'
    ]
  },
  {
    id: 7,
    name: '香煎三文鱼',
    calories: 320,
    prep_time: 5,
    cook_time: 10,
    difficulty: 'easy',
    tags: ['高蛋白', 'Omega-3'],
    cuisine: 'western',
    ingredients: [
      { name: '三文鱼', amount: '1块(200g)', category: '海鲜' },
      { name: '柠檬', amount: '半个', category: '水果' },
      { name: '黑胡椒', amount: '少许', category: '调味品' },
      { name: '盐', amount: '适量', category: '调味品' },
      { name: '橄榄油', amount: '1勺', category: '调味品' }
    ],
    steps: [
      '三文鱼用盐、黑胡椒腌制5分钟',
      '平底锅加橄榄油，中火加热',
      '鱼皮朝下煎4分钟至金黄',
      '翻面再煎3分钟，挤柠檬汁即可'
    ]
  },
  {
    id: 8,
    name: '杂粮饭配蒸蛋',
    calories: 200,
    prep_time: 10,
    cook_time: 30,
    difficulty: 'easy',
    tags: ['低脂', '均衡'],
    cuisine: 'chinese',
    ingredients: [
      { name: '杂粮米', amount: '100g', category: '谷物' },
      { name: '鸡蛋', amount: '2个', category: '蛋奶' },
      { name: '温水', amount: '适量', category: '其他' },
      { name: '酱油', amount: '1勺', category: '调味品' }
    ],
    steps: [
      '杂粮米洗净加水煮饭',
      '鸡蛋打散加1.5倍温水，过滤泡沫',
      '盖上保鲜膜，水开后蒸10分钟',
      '淋酱油即可搭配杂粮饭食用'
    ]
  }
]

const MOCK_DAILY_PLAN: DailyPlan = {
  breakfast: MOCK_RECIPES[3], // 紫薯燕麦粥
  lunch: MOCK_RECIPES[2], // 鸡胸肉沙拉
  dinner: MOCK_RECIPES[1], // 清蒸鲈鱼
  totalCalories: 650
}

// ─── Helper: safe fetch with fallback ───────────────────────

async function safeFetch<T>(url: string, options?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), ...options })
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

// ─── Public API ─────────────────────────────────────────────

/** Fetch recipes list, optionally filtered by a search query */
export async function fetchRecipes(query?: string): Promise<Recipe[]> {
  const url = query ? `${API_BASE}/recipes?q=${encodeURIComponent(query)}` : `${API_BASE}/recipes`
  const data = await safeFetch<Recipe[]>(url)
  if (data) return data

  // Fallback to mock data
  if (!query) return MOCK_RECIPES
  const q = query.toLowerCase()
  return MOCK_RECIPES.filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      r.tags.some((t) => t.toLowerCase().includes(q)) ||
      r.ingredients?.some((i) => i.name.toLowerCase().includes(q))
  )
}

/** Fetch personalized recipe recommendations based on health data */
export async function fetchRecommendation(healthData?: HealthData): Promise<Recipe[]> {
  const url = `${API_BASE}/recommend`
  const data = await safeFetch<Recipe[]>(url)
  if (data) return data

  // Fallback: simple recommendation logic based on health data
  if (!healthData) return MOCK_RECIPES.slice(0, 4)

  const recommended: Recipe[] = []
  if (healthData.heartRate > 90) {
    recommended.push(...MOCK_RECIPES.filter((r) => r.tags.includes('清淡')))
  }
  if (healthData.steps < 5000) {
    recommended.push(...MOCK_RECIPES.filter((r) => r.tags.includes('低脂')))
  }
  // Always include high-protein options
  recommended.push(...MOCK_RECIPES.filter((r) => r.tags.includes('高蛋白')))

  // Deduplicate
  const seen = new Set<number>()
  return recommended.filter((r) => {
    if (seen.has(r.id)) return false
    seen.add(r.id)
    return true
  })
}

/** Fetch daily meal plan (breakfast/lunch/dinner) */
export async function fetchDailyPlan(healthData?: HealthData): Promise<DailyPlan> {
  const url = `${API_BASE}/daily-plan`
  const data = await safeFetch<DailyPlan>(url)
  if (data) return data

  // Fallback: adjust mock plan based on health data
  if (healthData) {
    let plan = { ...MOCK_DAILY_PLAN }
    // If heart rate is high, pick lighter meals
    if (healthData.heartRate > 100) {
      plan = { ...plan, dinner: MOCK_RECIPES[4] } // 蒜蓉西兰花
    }
    // Recalculate total calories
    plan.totalCalories = plan.breakfast.calories + plan.lunch.calories + plan.dinner.calories
    return plan
  }
  return MOCK_DAILY_PLAN
}

/** Generate a shopping list from selected recipe IDs */
export async function generateShoppingList(recipeIds: number[]): Promise<ShoppingItem[]> {
  const data = await safeFetch<ShoppingItem[]>(`${API_BASE}/shopping-list`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipe_ids: recipeIds })
  })
  if (data) return data

  // Fallback: collect ingredients from mock recipes
  const recipes = MOCK_RECIPES.filter((r) => recipeIds.includes(r.id))
  const items: ShoppingItem[] = []
  for (const recipe of recipes) {
    for (const ing of recipe.ingredients ?? []) {
      items.push({ name: ing.name, amount: ing.amount, category: ing.category, checked: false })
    }
  }
  return items
}

/** Generate nutrition suggestions based on health data */
export function generateNutritionSuggestions(healthData?: HealthData): NutritionSuggestion[] {
  if (!healthData) {
    return [{ text: '暂无健康数据，推荐均衡饮食方案', type: 'info' }]
  }

  const suggestions: NutritionSuggestion[] = []

  if (healthData.heartRate > 90) {
    suggestions.push({ text: '心率偏高，建议选择清淡、低钠饮食', type: 'warning' })
  }

  if (healthData.steps < 5000) {
    suggestions.push({ text: '今日活动量较少，建议控制碳水摄入，选择低脂餐食', type: 'info' })
  }

  if (healthData.sleepHours < 7) {
    suggestions.push({ text: '睡眠不足，建议补充富含维生素B的食物（如全谷物、蛋类）', type: 'warning' })
  }

  if (healthData.spo2 < 96) {
    suggestions.push({ text: '血氧偏低，建议多摄入富含铁的食物（如菠菜、红肉）', type: 'warning' })
  }

  if (suggestions.length === 0) {
    suggestions.push({ text: '各项指标良好，保持均衡饮食即可！', type: 'success' })
  }

  suggestions.push({ text: '建议每日饮水 2000ml 以上，少食多餐', type: 'info' })

  return suggestions
}
