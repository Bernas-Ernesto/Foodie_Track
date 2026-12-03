const money = value => `₱${Number(value || 0).toFixed(2)}`
const keyFor = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

function lastSevenDays(orders, total) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today)
    day.setDate(today.getDate() - 6 + index)
    const key = keyFor(day)
    const dayOrders = orders.filter(order => order.createdAt && keyFor(new Date(order.createdAt)) === key)
    const completed = orders.filter(order => order.completedAt && keyFor(new Date(order.completedAt)) === key)
    return { day, label: day.toLocaleDateString([], { weekday: 'short' }), sales: completed.reduce((sum, order) => sum + total(order), 0), count: dayOrders.length }
  })
}

export function SalesTrend({ orders, total }) {
  const days = lastSevenDays(orders, total), max = Math.max(1, ...days.map(day => day.sales)), points = days.map((day, index) => `${64 + index * 82},${168 - (day.sales / max) * 126}`)
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${point}`).join(' ')
  const area = `${line} L556,178 L64,178 Z`
  return <div className="trend-chart"><svg viewBox="0 0 600 190" preserveAspectRatio="none" role="img" aria-label="Completed sales for the last seven days">{[42,84,126,168].map((y, index) => <g key={y}><line x1="48" x2="560" y1={y} y2={y} className="trend-gridline"/><text x="0" y={y + 3} className="trend-axis">{money(max * (1 - index / 3))}</text></g>)}<path d={area} fill="#69b8e8" fillOpacity=".18"/><path d={line} className="trend-line"/>{points.map((point, index) => <circle key={point + index} cx={point.split(',')[0]} cy={point.split(',')[1]} r="3.5" className="trend-point"><title>{days[index].label}: {money(days[index].sales)}</title></circle>)}</svg><div className="trend-labels">{days.map(day => <span key={keyFor(day.day)}>{day.label}</span>)}</div></div>
}

function ShiftConsistency({ orders }) {
  const shifts = Object.values(orders.reduce((groups, order) => { const id = order.shiftId || 'legacy'; groups[id] ||= { id, count: 0 }; groups[id].count++; return groups }, {})).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0)).slice(-8)
  const max = Math.max(1, ...shifts.map(shift => shift.count))
  return shifts.length ? <div className="volume-chart">{shifts.map(shift => { const date = Number(shift.id) ? new Date(Number(shift.id)) : null; const label = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString([], { month: 'numeric', day: 'numeric' }) : 'Prior'; return <div className="volume-column" key={shift.id}><b>{shift.count}</b><div className="volume-track"><i style={{ height: `${Math.max(8, shift.count / max * 100)}%` }}/></div><span>{label}</span></div> })}</div> : <p className="chart-empty">Shift consistency will appear after orders are recorded.</p>
}

function PaymentMix({ orders, total }) {
  const amounts = ['CASH', 'BANK'].map(method => orders.filter(order => order.paymentMethod?.toUpperCase() === method).reduce((sum, order) => sum + total(order), 0))
  const sum = amounts[0] + amounts[1], cashPct = sum ? amounts[0] / sum * 100 : 0
  return <div className="payment-mix"><div className="payment-pie" role="img" aria-label={`Cash ${cashPct.toFixed(0)} percent, Bank ${(100 - cashPct).toFixed(0)} percent`} style={{ background: sum ? `conic-gradient(#4da5dc 0 ${cashPct}%, #253b50 ${cashPct}% 100%)` : '#eaf0f4' }}><div><b>{money(sum)}</b><span>total paid</span></div></div><div className="payment-legend">{['CASH', 'BANK'].map((method, index) => <div key={method}><span className={`payment-swatch payment-swatch-${method.toLowerCase()}`}/><b>{method}</b><strong>{money(amounts[index])}</strong><small>{sum ? `${(amounts[index] / sum * 100).toFixed(0)}%` : '0%'}</small></div>)}</div></div>
}

export function AnalyticsView({ orders, completedOrders, total, sales, averageOrder, lowStock, popularProducts }) {
  const days = lastSevenDays(orders, total)
  return <div className="analytics-view"><div className="analytics-metrics"><article><span>Completed sales</span><b>{money(sales)}</b><small>All recorded completed orders</small></article><article><span>Orders entered</span><b>{orders.length}</b><small>{orders.filter(order => order.status !== 'Completed').length} still in queue</small></article><article><span>Average order</span><b>{money(averageOrder)}</b><small>Completed sales per order</small></article><article><span>Low stock items</span><b>{lowStock.length}</b><small>Tracked foods with 5 or fewer left</small></article></div>
    <div className="analytics-charts"><section className="panel analytics-panel"><div className="panel-head"><div><h2>Sales trend</h2><p>Completed sales by day · last 7 days</p></div><strong className="chart-total">{money(days.reduce((sum, day) => sum + day.sales, 0))}</strong></div><SalesTrend orders={orders} total={total}/></section><section className="panel analytics-panel"><div className="panel-head"><div><h2>Shift consistency</h2><p>Orders recorded in each shift</p></div><strong className="chart-total">{orders.length}</strong></div><ShiftConsistency orders={orders}/></section><section className="panel analytics-panel"><div className="panel-head"><div><h2>Payment methods</h2><p>Order totals by payment method</p></div></div><PaymentMix orders={orders} total={total}/></section></div>
    <section className="panel analytics-panel best-sellers"><div className="panel-head"><div><h2>Best sellers</h2><p>Most ordered foods across recorded orders</p></div><span className="subtle-count">{completedOrders.length} completed orders</span></div>{popularProducts.length ? <div className="rank-list">{popularProducts.map((product, index) => <div className="rank-row" key={product.id}><span className="rank-number">{String(index + 1).padStart(2, '0')}</span><span className="rank-food">{product.name}<small>{product.category}</small></span><b>{product.sold}</b><small>sold</small><strong>{money(product.price)}</strong></div>)}</div> : <p className="chart-empty">Food sales will appear here after orders are completed.</p>}</section>
  </div>
}
