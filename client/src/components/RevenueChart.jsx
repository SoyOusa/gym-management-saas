
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

function RevenueChart({ data = [], currency = 'USD' }) {
  const formatCurrency = (value) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value)

  const formatDate = (date) =>
    new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })

  if (!data.length) {
    return (
      <div className="chart-empty">
        <p>No revenue recorded for this period.</p>
        <span>Paid transactions will appear here.</span>
      </div>
    )
  }

  const chartData = data.map((item) => ({
    ...item,
    day: formatDate(item.date).replace(/, \d{4}$/, ''),
  }))

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null

    const item = payload[0].payload

    return (
      <div className="revenue-tooltip">
        <span>{formatDate(item.date)}</span>
        <strong>{formatCurrency(item.revenue)}</strong>
      </div>
    )
  }

  return (
    <div className="revenue-chart">
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart
          data={chartData}
          margin={{ top: 15, right: 15, left: 5, bottom: 5 }}
        >
          <defs>
            <linearGradient
              id="revenueGradient"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#b6f34a" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#b6f34a" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="#2b3039"
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="day"
            stroke="#686f7a"
            tick={{ fill: '#9a9fa9', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={25}
          />

          <YAxis
            tickFormatter={formatCurrency}
            tick={{ fill: '#9a9fa9', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={75}
          />

          <Tooltip
            content={<CustomTooltip />}
            cursor={{ stroke: '#b6f34a', strokeDasharray: '4 4' }}
          />

          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#b6f34a"
            strokeWidth={3}
            fill="url(#revenueGradient)"
            activeDot={{
              r: 6,
              fill: '#b6f34a',
              stroke: '#101216',
              strokeWidth: 2,
            }}
            animationDuration={800}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export default RevenueChart
