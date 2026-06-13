'use client'

import { cn } from '@cherrystudio/ui/lib/utils'
import * as React from 'react'

// Chart components for recharts integration
// These are thin wrappers that provide consistent styling and data-slot attributes

// ─── Theming context ─────────────────────────────────────────────────────

type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    color?: string
    theme?: Record<string, string>
  }
>

type ChartContextProps = {
  config: ChartConfig
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

// ─── ChartContainer ──────────────────────────────────────────────────────

function ChartContainer({
  config,
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  config: ChartConfig
  children: React.ReactNode
}) {
  return (
    <ChartContext value={{ config }}>
      <div
        data-slot="chart-container"
        className={cn(
          '[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke]]:fill-background [&_.recharts-layer]:outline-none [&_.recharts-polar-grid_[stroke]]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line-line]:stroke-border [&_.recharts-sector[stroke]]:fill-background [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none',
          className
        )}
        {...props}>
        {children}
      </div>
    </ChartContext>
  )
}

// ─── ChartStyle (injects CSS variables for chart theming) ────────────────

function ChartStyle({ config }: { config: ChartConfig }) {
  return (
    <style
      data-slot="chart-style"
      dangerouslySetInnerHTML={{
        __html: Object.entries(config)
          .map(([key, value]) =>
            value.color || value.theme
              ? `--color-${key}: ${value.theme?.light ?? value.color}; --color-${key}-dark: ${value.theme?.dark ?? value.color}`
              : ''
          )
          .filter(Boolean)
          .join('; ')
      }}
    />
  )
}

// ─── ChartTooltip ────────────────────────────────────────────────────────

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = 'dot',
  hideLabel = false,
  ...props
}: React.ComponentProps<'div'> & {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string; dataKey: string }>
  indicator?: 'line' | 'dot' | 'dashed'
  hideLabel?: boolean
  nameKey?: string
  label?: string
}) {
  if (!active || !payload?.length) return null

  return (
    <div
      data-slot="chart-tooltip-content"
      className={cn(
        'grid min-w-[8rem] items-start gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl',
        className
      )}
      {...props}>
      {!hideLabel && <div className="font-medium text-foreground">{props.label}</div>}
      <div className="grid gap-1.5">
        {payload.map((item, index) => (
          <div key={item.dataKey + index} className="flex items-center gap-1.5">
            {indicator === 'dot' && (
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
            )}
            {indicator === 'line' && <span className="h-0.5 w-4 shrink-0" style={{ backgroundColor: item.color }} />}
            {indicator === 'dashed' && (
              <span className="h-0.5 w-4 shrink-0 border-t-2 border-dashed" style={{ borderColor: item.color }} />
            )}
            <span className="text-muted-foreground">{item.name}</span>
            <span className="ml-auto font-mono font-medium tabular-nums text-foreground">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ChartTooltip({
  className,
  ...props
}: React.ComponentProps<'div'> & {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string; dataKey: string }>
  indicator?: 'line' | 'dot' | 'dashed'
  hideLabel?: boolean
  nameKey?: string
  label?: string
}) {
  return <ChartTooltipContent className={className} {...props} />
}

// ─── ChartLegend ─────────────────────────────────────────────────────────

function ChartLegendContent({
  className,
  payload,
  ...props
}: React.ComponentProps<'div'> & {
  payload?: Array<{ value: string; color: string; dataKey: string }>
}) {
  if (!payload?.length) return null

  return (
    <div
      data-slot="chart-legend-content"
      className={cn('flex items-center justify-center gap-4', className)}
      {...props}>
      {payload.map((item) => (
        <div key={item.dataKey} className="flex items-center gap-1.5 text-xs">
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
          <span className="text-muted-foreground">{item.value}</span>
        </div>
      ))}
    </div>
  )
}

function ChartLegend({
  className,
  ...props
}: React.ComponentProps<'div'> & {
  payload?: Array<{ value: string; color: string; dataKey: string }>
}) {
  return <ChartLegendContent className={className} {...props} />
}

export {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
  ChartTooltip,
  ChartTooltipContent
}
