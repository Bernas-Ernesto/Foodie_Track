import { useEffect, useRef } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Utensils, X, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'

const money = value => `₱${Number(value || 0).toFixed(2)}`
const dateKey = value => { const date = new Date(value); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
const SHIFT_DURATION = 10 * 60 * 60 * 1000

export function ShiftClosed({ shift, shiftValid, orders, total, month, setMonth, onSelectDay }) {
  const year = month.getFullYear(), monthIndex = month.getMonth(), firstWeekday = new Date(year, monthIndex, 1).getDay(), dayCount = new Date(year, monthIndex + 1, 0).getDate()
  const days = [...Array(firstWeekday).fill(null), ...Array.from({ length: dayCount }, (_, index) => new Date(year, monthIndex, index + 1))]
  const salesFor = day => orders.filter(order => order.status === 'Completed' && order.completedAt && dateKey(order.completedAt) === dateKey(day)).reduce((sum, order) => sum + total(order), 0)
  const resumeUntil = shiftValid ? new Date(shift.startAt + SHIFT_DURATION).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null
  return <motion.section className="shift-closed-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
    <div className="shift-closed-heading"><div className="shift-gate-icon"><Utensils size={25}/></div><div><span className="eyebrow">FOODIETRACK V.1</span><h1>Shift closed</h1><p>{shiftValid ? `Your shift is paused. Toggle above to resume before ${resumeUntil}.` : shift?.closedAt ? 'This shift is closed. Start a new shift with the switch above; previous shift orders are locked.' : shift ? 'This shift expired after 10 hours. Start a new shift with the switch above; previous shift orders are locked.' : 'Use the switch above to enter your starting cash and open today’s shift.'}</p></div></div>
    <section className="panel calendar-panel"><div className="panel-head"><div><h2>Daily sales</h2><p>Choose a date to review its completed sales.</p></div><div className="calendar-month"><button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft size={17}/></button><b>{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</b><button className="icon-btn" aria-label="Next month" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight size={17}/></button></div></div>
      <div className="calendar-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{days.map((day, index) => day ? <button key={dateKey(day)} className={`calendar-day ${dateKey(day) === dateKey(new Date()) ? 'calendar-today' : ''} ${salesFor(day) ? 'calendar-has-sales' : ''}`} onClick={() => onSelectDay(day)} aria-label={`${day.toLocaleDateString()} sales ${money(salesFor(day))}`}><b>{day.getDate()}</b>{salesFor(day) > 0 && <small>{money(salesFor(day))}</small>}</button> : <span className="calendar-day calendar-blank" key={`blank-${index}`}/>)}</div>
      <div className="calendar-hint"><CalendarDays size={14}/> Sales are counted when an order is marked completed.</div>
    </section>
  </motion.section>
}

export function StartShiftModal({ value, onChange, onClose, onSubmit }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close() }, [])
  return <dialog ref={dialog} className="shift-dialog" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === dialog.current) onClose() }}><form className="order-modal" onSubmit={onSubmit}><div className="modal-head"><div><span className="eyebrow">OPEN TODAY’S SHIFT</span><h2>Starting cash</h2><p>Enter the cash currently in the register.</p></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button></div><label className="field-label">Cash in cashier (PHP)<input autoFocus required type="number" min="0" step="0.01" inputMode="decimal" value={value} onChange={event => onChange(event.target.value)} placeholder="0.00"/></label><button className="primary-btn modal-submit">Open shift <ArrowUpRight size={15}/></button></form></dialog>
}

export function DaySalesModal({ day, orders, total, onClose }) {
  const dialog = useRef(null), sales = orders.reduce((sum, order) => sum + total(order), 0)
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close() }, [])
  return <dialog ref={dialog} className="shift-dialog" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === dialog.current) onClose() }}><section className="order-modal day-sales-modal"><div className="modal-head"><div><span className="eyebrow">DAILY SALES</span><h2>{day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2><p>{orders.length} completed {orders.length === 1 ? 'order' : 'orders'}</p></div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button></div><div className="day-sales-total"><span>Total sales</span><b>{money(sales)}</b></div><div className="day-sales-orders">{orders.length ? orders.map(order => <div className="day-sales-row" key={order.id}><span>Order {order.number}<small>{new Date(order.completedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></span><b>{money(total(order))}</b></div>) : <div className="empty-inline">No completed sales recorded for this date.</div>}</div><button className="primary-btn modal-submit" onClick={onClose}>Done</button></section></dialog>
}
