import { memo, useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const tick = { fill: '#68677b', fontSize: 11 }
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const units = {
  weight_kg: ' kg',
  distance: ' km',
  cardio_distance_km: ' km',
  workout_minutes: ' min',
  calories_burned: ' kcal',
}

function TrendChart({ data, metric, label }) {
  const id = useId().replaceAll(':', '')
  const weight = metric === 'weight_kg'
  return (
    <div className="chart" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%" debounce={60}>
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 18, top: 12, bottom: 6 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e5e5ee" strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={tick}
            tickMargin={10}
            minTickGap={14}
          />
          <YAxis
            domain={weight ? ['dataMin - 2', 'dataMax + 2'] : [0, 'auto']}
            axisLine={false}
            tickLine={false}
            tick={tick}
            width={44}
            tickFormatter={(value) => compact.format(value)}
          />
          <Tooltip
            isAnimationActive={false}
            contentStyle={{ border: '1px solid var(--line)', borderRadius: 12, fontSize: 13 }}
            formatter={(value) => [
              (weight ? Number(value).toFixed(2) : Number(value).toLocaleString()) +
                (units[metric] || ''),
              label,
            ]}
          />
          <Area
            dataKey={metric}
            type="monotone"
            stroke="var(--brand)"
            strokeWidth={2.8}
            dot={data.length <= 10 ? { r: 3.5, strokeWidth: 2, fill: 'white' } : false}
            fill={'url(#' + id + ')'}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
export default memo(TrendChart)
