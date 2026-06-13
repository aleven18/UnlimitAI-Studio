import { Badge, Button, Input, Tabs, TabsContent, TabsList, TabsTrigger } from '@cherrystudio/ui'
import { Check, Flame, Clock, Package, Plus, Search, ShoppingCart, X } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loggerService } from '@logger'

const logger = loggerService.withContext('NutritionPanel')

import type { HealthData } from '@renderer/components/AIOffice/HealthPanel'
import {
  fetchDailyPlan,
  fetchRecipes,
  generateNutritionSuggestions,
  generateShoppingList,
  type DailyPlan,
  type Recipe,
  type ShoppingItem
} from '@renderer/services/NutritionService'

// ─── Props ──────────────────────────────────────────────────

export interface NutritionPanelProps {
  visible: boolean
  onClose: () => void
  healthData?: HealthData
}

// ─── Tag color mapping ─────────────────────────────────────

const TAG_COLORS: Record<string, string> = {
  快手菜: '#1890ff',
  家常: '#8c8c8c',
  清淡: '#52c41a',
  高蛋白: '#722ed1',
  低脂: '#13c2c2',
  减脂: '#eb2f96',
  高纤维: '#52c41a',
  早餐: '#fa8c16',
  Omega3: '#2f54eb',
  暖胃: '#fa541c',
  均衡: '#1890ff'
}

// ─── RecipeCard sub-component ───────────────────────────────

const RecipeCard: FC<{
  recipe: Recipe
  expanded: boolean
  onToggle: () => void
  onAddToShopping: (id: number) => void
  difficultyLabels: Record<string, { label: string; color: string }>
  ingredientLabel: string
  stepsLabel: string
  addToCartLabel: string
}> = ({
  recipe,
  expanded,
  onToggle,
  onAddToShopping,
  difficultyLabels,
  ingredientLabel,
  stepsLabel,
  addToCartLabel
}) => (
  <div className="cursor-pointer rounded-lg border border-white/[0.08] bg-white/[0.04] p-3" onClick={onToggle}>
    {/* Recipe header */}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div style={{ flex: 1 }}>
        <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: 500, marginBottom: 4 }}>
          {recipe.name}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
          {recipe.tags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="text-[11px] leading-[18px]"
              style={{
                background: TAG_COLORS[tag] ? `${TAG_COLORS[tag]}20` : undefined,
                color: TAG_COLORS[tag] ?? undefined,
                border: 'none'
              }}>
              {tag}
            </Badge>
          ))}
        </div>
      </div>
      {/* Image placeholder */}
      <div className="ml-2 flex size-14 shrink-0 items-center justify-center rounded-md bg-white/[0.06]">
        <Package className="size-5 text-white/20" />
      </div>
    </div>

    {/* Meta info */}
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 4 }}>
      <span style={{ color: '#faad14', fontSize: 12 }} className="flex items-center gap-1">
        <Flame className="size-3" /> {recipe.calories} kcal
      </span>
      <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }} className="flex items-center gap-1">
        <Clock className="size-3" /> {recipe.prep_time + recipe.cook_time} min
      </span>
      <Badge
        variant="secondary"
        className="text-[11px] leading-[16px]"
        style={{
          background: `${difficultyLabels[recipe.difficulty].color}20`,
          color: difficultyLabels[recipe.difficulty].color,
          border: 'none'
        }}>
        {difficultyLabels[recipe.difficulty].label}
      </Badge>
    </div>

    {/* Expanded details */}
    {expanded && (
      <div style={{ marginTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
        {recipe.ingredients && recipe.ingredients.length > 0 && (
          <div style={{ marginBottom: 8 }}>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 4 }}>🥘 {ingredientLabel}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {recipe.ingredients.map((ing, i) => (
                <Badge
                  key={i}
                  variant="outline"
                  className="text-[11px]"
                  style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.7)' }}>
                  {ing.name} {ing.amount}
                </Badge>
              ))}
            </div>
          </div>
        )}
        {recipe.steps && recipe.steps.length > 0 && (
          <div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 4 }}>👨‍🍳 {stepsLabel}</div>
            <ol style={{ margin: 0, paddingLeft: 16 }}>
              {recipe.steps.map((step, i) => (
                <li
                  key={i}
                  style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, lineHeight: '20px', marginBottom: 2 }}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          className="mt-2 text-[11px]"
          onClick={(e) => {
            e.stopPropagation()
            onAddToShopping(recipe.id)
          }}>
          <ShoppingCart className="size-3" />
          {addToCartLabel}
        </Button>
      </div>
    )}
  </div>
)

// ─── Main NutritionPanel ────────────────────────────────────

const NutritionPanel: FC<NutritionPanelProps> = ({ visible, onClose, healthData }) => {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState('daily')
  const [searchQuery, setSearchQuery] = useState('')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(null)
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([])
  const [expandedRecipeId, setExpandedRecipeId] = useState<number | null>(null)
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<Set<number>>(new Set())

  const suggestions = useMemo(() => generateNutritionSuggestions(healthData), [healthData])

  // i18n-driven labels
  const difficultyLabels = useMemo(
    () => ({
      easy: { label: t('aiOffice.nutrition.difficulty.easy', '简单'), color: '#52c41a' },
      medium: { label: t('aiOffice.nutrition.difficulty.medium', '中等'), color: '#faad14' },
      hard: { label: t('aiOffice.nutrition.difficulty.hard', '较难'), color: '#ff4d4f' }
    }),
    [t]
  )

  const mealLabels = useMemo(
    () => ({
      breakfast: { icon: '🌅', label: t('aiOffice.nutrition.breakfast', '早餐') },
      lunch: { icon: '☀️', label: t('aiOffice.nutrition.lunch', '午餐') },
      dinner: { icon: '🌙', label: t('aiOffice.nutrition.dinner', '晚餐') }
    }),
    [t]
  )

  const ingredientLabel = t('aiOffice.nutrition.ingredients', '食材')
  const stepsLabel = t('aiOffice.nutrition.steps', '步骤')
  const addToCartLabel = t('aiOffice.nutrition.addToCart', '加入购物清单')

  // Load recipes
  useEffect(() => {
    if (!visible) return
    fetchRecipes()
      .then(setRecipes)
      .catch((err) => logger.error('fetchRecipes failed', err as Error))
  }, [visible])

  // Load daily plan
  useEffect(() => {
    if (!visible) return
    fetchDailyPlan(healthData)
      .then(setDailyPlan)
      .catch((err) => logger.error('fetchDailyPlan failed', err as Error))
  }, [visible, healthData])

  // Search handler
  useEffect(() => {
    if (!visible || activeTab !== 'library') return
    const timer = setTimeout(() => {
      fetchRecipes(searchQuery || undefined).then(setRecipes)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery, visible, activeTab])

  const handleAddToShopping = useCallback((recipeId: number) => {
    setSelectedRecipeIds((prev) => {
      const next = new Set(prev)
      next.add(recipeId)
      return next
    })
  }, [])

  const handleGenerateShoppingList = useCallback(async () => {
    if (selectedRecipeIds.size === 0) return
    try {
      const items = await generateShoppingList(Array.from(selectedRecipeIds))
      setShoppingList(items)
      setActiveTab('shopping')
    } catch (err) {
      logger.error('generateShoppingList failed', err as Error)
    }
  }, [selectedRecipeIds])

  const handleCheckItem = useCallback((index: number) => {
    setShoppingList((prev) => prev.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item)))
  }, [])

  // Group shopping items by category
  const groupedShopping = useMemo(() => {
    const groups: Record<string, ShoppingItem[]> = {}
    for (const item of shoppingList) {
      if (!groups[item.category]) groups[item.category] = []
      groups[item.category].push(item)
    }
    return Object.entries(groups)
  }, [shoppingList])

  // Filtered recipes for library tab
  const displayRecipes = recipes

  // Meals for daily plan
  const meals = useMemo(() => {
    if (!dailyPlan) return []
    return [
      { key: 'breakfast' as const, recipe: dailyPlan.breakfast },
      { key: 'lunch' as const, recipe: dailyPlan.lunch },
      { key: 'dinner' as const, recipe: dailyPlan.dinner }
    ]
  }, [dailyPlan])

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 380,
        zIndex: 20,
        background: 'rgba(15, 15, 30, 0.92)',
        backdropFilter: 'blur(12px)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
        transform: visible ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s ease-in-out',
        overflowY: 'auto',
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 16, fontWeight: 600 }}>
          🍽️ {t('aiOffice.nutrition.title', 'AI 营养师')}
        </span>
        <Button variant="ghost" size="icon-sm" onClick={onClose} className="text-white/50 hover:text-white/80">
          <X className="size-4" />
        </Button>
      </div>

      {/* Nutrition suggestions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {suggestions.map((s, i) => (
          <div
            key={i}
            style={{
              fontSize: 12,
              lineHeight: '20px',
              color: s.type === 'warning' ? '#faad14' : s.type === 'success' ? '#52c41a' : 'rgba(255,255,255,0.6)',
              padding: '4px 8px',
              background: 'rgba(255,255,255,0.03)',
              borderRadius: 4
            }}>
            {s.text}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
        <TabsList className="w-full">
          <TabsTrigger value="daily" className="flex-1">
            {t('aiOffice.nutrition.tabDaily', '今日推荐')}
          </TabsTrigger>
          <TabsTrigger value="library" className="flex-1">
            {t('aiOffice.nutrition.tabLibrary', '食谱库')}
          </TabsTrigger>
          <TabsTrigger value="shopping" className="flex-1">
            {t('aiOffice.nutrition.tabShopping', '购物清单')}
            {shoppingList.length > 0 && (
              <span style={{ fontSize: 11, color: '#faad14', marginLeft: 4 }}>({shoppingList.length})</span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Daily tab */}
        <TabsContent value="daily">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {meals.map(({ key, recipe }) => (
              <div key={key}>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 4 }}>
                  {mealLabels[key].icon} {mealLabels[key].label}
                </div>
                <RecipeCard
                  recipe={recipe}
                  expanded={expandedRecipeId === recipe.id}
                  onToggle={() => setExpandedRecipeId(expandedRecipeId === recipe.id ? null : recipe.id)}
                  onAddToShopping={handleAddToShopping}
                  difficultyLabels={difficultyLabels}
                  ingredientLabel={ingredientLabel}
                  stepsLabel={stepsLabel}
                  addToCartLabel={addToCartLabel}
                />
              </div>
            ))}

            {dailyPlan && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  background: 'rgba(255,255,255,0.03)',
                  borderRadius: 6,
                  marginTop: 4
                }}>
                <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>
                  {t('aiOffice.nutrition.totalCalories', '今日总热量')}
                </span>
                <span style={{ color: '#faad14', fontSize: 16, fontWeight: 600 }}>{dailyPlan.totalCalories} kcal</span>
              </div>
            )}

            <Button
              variant="default"
              size="sm"
              className="mt-1 w-full"
              onClick={handleGenerateShoppingList}
              disabled={selectedRecipeIds.size === 0}>
              <ShoppingCart className="size-3" />
              {t('aiOffice.nutrition.generateCart', '生成购物清单（已选 {{count}} 道菜）', {
                count: selectedRecipeIds.size
              })}
            </Button>
          </div>
        </TabsContent>

        {/* Library tab */}
        <TabsContent value="library">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="relative">
              <Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-white/30" />
              <Input
                placeholder={t('aiOffice.nutrition.searchPlaceholder', '搜索菜名、食材、标签...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-white/[0.06] pl-9"
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {displayRecipes.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  expanded={expandedRecipeId === recipe.id}
                  onToggle={() => setExpandedRecipeId(expandedRecipeId === recipe.id ? null : recipe.id)}
                  onAddToShopping={handleAddToShopping}
                  difficultyLabels={difficultyLabels}
                  ingredientLabel={ingredientLabel}
                  stepsLabel={stepsLabel}
                  addToCartLabel={addToCartLabel}
                />
              ))}
              {displayRecipes.length === 0 && (
                <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 13, padding: 24 }}>
                  {t('aiOffice.nutrition.noRecipes', '未找到相关食谱')}
                </div>
              )}
            </div>

            {selectedRecipeIds.size > 0 && (
              <Button variant="default" size="sm" className="w-full" onClick={handleGenerateShoppingList}>
                <Plus className="size-3" />
                {t('aiOffice.nutrition.generateCartShort', '生成购物清单（{{count}} 道菜）', {
                  count: selectedRecipeIds.size
                })}
              </Button>
            )}
          </div>
        </TabsContent>

        {/* Shopping tab */}
        <TabsContent value="shopping">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {shoppingList.length === 0 && (
              <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 13, padding: 24 }}>
                {t('aiOffice.nutrition.emptyShopping', '请先从「今日推荐」或「食谱库」中选择菜品后生成购物清单')}
              </div>
            )}
            {groupedShopping.map(([category, items]) => (
              <div key={category}>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 4, fontWeight: 500 }}>
                  📂 {category}
                </div>
                <div className="space-y-0">
                  {items.map((item) => {
                    const globalIndex = shoppingList.indexOf(item)
                    return (
                      <div
                        key={globalIndex}
                        className="flex cursor-pointer items-center gap-2 border-white/[0.04] border-b px-2 py-1"
                        onClick={() => handleCheckItem(globalIndex)}>
                        <Check
                          className="size-3 shrink-0"
                          style={{ color: item.checked ? '#52c41a' : 'rgba(255,255,255,0.2)' }}
                        />
                        <span
                          className="flex-1 text-[13px]"
                          style={{
                            color: item.checked ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
                            textDecoration: item.checked ? 'line-through' : 'none'
                          }}>
                          {item.name}
                        </span>
                        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>{item.amount}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default NutritionPanel
