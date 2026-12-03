import { useEffect, useRef, useState } from 'react'
import { Activity, AlertTriangle, ArrowUpRight, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Download, ImagePlus, LayoutDashboard, LogOut, Menu, MoreHorizontal, Package, PanelLeftClose, PanelLeftOpen, Plus, Search, ShoppingBag, Utensils, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { DaySalesModal, ShiftClosed, StartShiftModal } from './ShiftUI.jsx'
import { AnalyticsView, SalesTrend } from './Analytics.jsx'
import { Auth, SupabaseSetup } from './Auth.jsx'
import FluxLines from './FluxLines.jsx'
import { ProfileModal } from './ProfileModal.jsx'
import { supabase } from './supabase.js'
import systemLogo from '../System_Logo.png'

const money = value => `\u20B1${Number(value || 0).toFixed(2)}`
const load = key => { try { return JSON.parse(localStorage.getItem(key)) || [] } catch { return [] } }
const loadOrders = () => { const saved = load('foodietrack-v1-orders'); return saved.map((order, index) => ({ ...order, number: order.number ?? ((saved.length - index - 1) % 30) + 1 })) }
const loadNextNumber = () => { const value = Number(localStorage.getItem('foodietrack-v1-next-number')); if (Number.isInteger(value) && value >= 1 && value <= 30) return value; const saved = load('foodietrack-v1-orders'); return saved.length ? ((saved[0].number || saved.length) % 30) + 1 : 1 }
const SHIFT_DURATION = 10 * 60 * 60 * 1000
const loadShift = () => { try { const shift = JSON.parse(localStorage.getItem('foodietrack-v1-shift')); if (shift?.startAt) return { ...shift, open: Boolean(shift.open && Date.now() < shift.startAt + SHIFT_DURATION) } } catch {} return localStorage.getItem('foodietrack-v1-ready') === 'true' ? { id: 'legacy', startAt: Date.now(), openingCash: 0, open: true } : null }
const loadLocalState = () => ({ products: load('foodietrack-v1-products'), orders: loadOrders(), shift: loadShift(), nextNumber: loadNextNumber() })
const dateKey = value => { const date = new Date(value); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
const nav = [{ label: 'Overview', icon: LayoutDashboard }, { label: 'Orders', icon: ShoppingBag }, { label: 'Menu & stock', icon: Package }, { label: 'Analytics', icon: Activity }, { label: 'Shift', icon: Clock3 }]
function App() {
  const [products, setProducts] = useState(() => load('foodietrack-v1-products'))
  const [orders, setOrders] = useState(loadOrders)
  const [page, setPage] = useState('Overview')
  const [loading, setLoading] = useState(true)
  const [showProduct, setShowProduct] = useState(false)
  const [stockProduct, setStockProduct] = useState(null)
  const [editing, setEditing] = useState(null)
  const [cart, setCart] = useState([])
  const [nextNumber, setNextNumber] = useState(loadNextNumber)
  const [orderType, setOrderType] = useState('Dine in')
  const [shift, setShift] = useState(loadShift)
  const [now, setNow] = useState(Date.now)
  const [showStartShift, setShowStartShift] = useState(false)
  const [openingCash, setOpeningCash] = useState('')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedDay, setSelectedDay] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [toast, setToast] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [showProfile, setShowProfile] = useState(false)
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [dataReady, setDataReady] = useState(false)
  const [darkTheme, setDarkTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('motion-theme')
      return saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    } catch { return false }
  })
  const [databaseError, setDatabaseError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const syncQueue = useRef(Promise.resolve())
  const activeUserId = useRef(null)
  const shiftValid = Boolean(shift && !shift.closedAt && now < shift.startAt + SHIFT_DURATION)
  const ready = Boolean(shift?.open && shiftValid)
  useEffect(() => { const timer = setTimeout(() => setLoading(false), 800); return () => clearTimeout(timer) }, [])
  useEffect(() => {
    const syncTheme = event => setDarkTheme(event.detail.colorScheme === 'dark')
    document.addEventListener('colorschemechange', syncTheme)
    const theme = document.documentElement.dataset.theme
    if (theme) setDarkTheme(theme === 'dark')
    return () => document.removeEventListener('colorschemechange', syncTheme)
  }, [])
  useEffect(() => {
    if (!supabase) return
    let active = true
    const updateSession = nextSession => {
      const nextUserId = nextSession?.user?.id || null
      if (activeUserId.current !== nextUserId) {
        activeUserId.current = nextUserId
        setDataReady(false)
        setDatabaseError('')
      }
      setSession(nextSession)
    }
    supabase.auth.getSession().then(({ data, error }) => { if (active) { updateSession(data.session); setAuthReady(true); if (error) setDatabaseError(error.message) } })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => updateSession(nextSession))
    return () => { active = false; subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    const userId = session?.user?.id
    if (!supabase || !userId) return
    let active = true
    setDataReady(false)
    const loadCloudState = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const { data: row, error } = await supabase.from('foodietrack_state').select('data').eq('user_id', userId).maybeSingle().abortSignal(AbortSignal.timeout(15000))
          if (error) throw error
          let state = row?.data
          if (!state) {
            const owner = localStorage.getItem('foodietrack-v1-user')
            state = !owner || owner === userId ? loadLocalState() : { products: [], orders: [], shift: null, nextNumber: 1 }
            const { error: saveError } = await supabase.from('foodietrack_state').upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() }).abortSignal(AbortSignal.timeout(15000))
            if (saveError) throw saveError
          }
          if (!active) return
          setProducts(Array.isArray(state.products) ? state.products : [])
          setOrders(Array.isArray(state.orders) ? state.orders : [])
          setShift(state.shift?.startAt ? { ...state.shift, open: Boolean(state.shift.open && !state.shift.closedAt && Date.now() < state.shift.startAt + SHIFT_DURATION) } : null)
          setNextNumber(Number.isInteger(state.nextNumber) && state.nextNumber >= 1 && state.nextNumber <= 30 ? state.nextNumber : 1)
          localStorage.setItem('foodietrack-v1-user', userId)
          setDatabaseError(''); setDataReady(true)
          return
        } catch (error) {
          if (!active) return
          if (attempt === 2) setDatabaseError(error.message || 'Could not load your Supabase data.')
          else await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
        }
      }
    }
    loadCloudState()
    return () => { active = false }
  }, [session?.user?.id, loadAttempt])
  useEffect(() => { if (!shift?.startAt) return; const remaining = shift.startAt + SHIFT_DURATION - Date.now(); if (remaining <= 0) { setNow(Date.now()); return } const timer = setTimeout(() => setNow(Date.now()), remaining); return () => clearTimeout(timer) }, [shift?.startAt])
  // shortcut: menu images are stored in browser storage; move them to file storage if the menu exceeds browser quota.
  useEffect(() => {
    if (!dataReady || !session?.user?.id || !supabase) return
    const state = { products, orders, shift, nextNumber }
    const timer = setTimeout(() => {
      syncQueue.current = syncQueue.current.catch(() => {}).then(async () => {
        const { error } = await supabase.from('foodietrack_state').upsert({ user_id: session.user.id, data: state, updated_at: new Date().toISOString() })
        if (error) setDatabaseError(`Database save failed: ${error.message}`)
        else setDatabaseError('')
      }).catch(error => setDatabaseError(`Database save failed: ${error.message || 'Network error'}`))
    }, 300)
    localStorage.setItem('foodietrack-v1-products', JSON.stringify(products)); localStorage.setItem('foodietrack-v1-orders', JSON.stringify(orders)); localStorage.setItem('foodietrack-v1-ready', String(ready)); localStorage.setItem('foodietrack-v1-shift', JSON.stringify(shift)); localStorage.setItem('foodietrack-v1-next-number', String(nextNumber)); localStorage.setItem('foodietrack-v1-user', session.user.id); localStorage.removeItem('bluebird-products'); localStorage.removeItem('bluebird-orders')
    return () => clearTimeout(timer)
  }, [products, orders, ready, shift, nextNumber, dataReady, session?.user?.id])
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 2600); return () => clearTimeout(timer) } }, [toast])
  const priceOf = line => line.unitPrice ?? (products.find(product => product.id === line.id)?.price || 0)
  const total = order => order.items.reduce((sum, line) => sum + priceOf(line) * line.qty, 0)
  const cartTotal = cart.reduce((sum, line) => sum + priceOf(line) * line.qty, 0)
  const lowStock = products.filter(product => product.stock != null && product.stock <= 5)
  const activeOrders = orders.filter(order => order.status !== 'Completed')
  const filteredOrders = orders.filter(order => (filter === 'All' || order.status === filter) && String(order.number).includes(search.trim()))
  const completedOrders = orders.filter(order => order.status === 'Completed')
  const sales = completedOrders.reduce((sum, order) => sum + total(order), 0)
  const averageOrder = completedOrders.length ? sales / completedOrders.length : 0
  const popularProducts = products.map(product => ({ ...product, sold: orders.reduce((sum, order) => sum + order.items.filter(item => item.id === product.id).reduce((qty, item) => qty + item.qty, 0), 0) })).filter(product => product.sold).sort((a, b) => b.sold - a.sold).slice(0, 4)
  const notify = message => setToast(message)
  const startOrder = () => { setPage('Orders'); setEditing(null); setCart([]); setOrderType('Dine in') }
  const canManageOrder = order => shiftValid && (order.shiftId ? order.shiftId === shift?.id : shift?.id === 'legacy')
  const updateStatus = id => setOrders(current => current.map(order => order.id === id && canManageOrder(order) ? { ...order, status: order.status === 'Preparing' ? 'Ready' : 'Completed', completedAt: order.status === 'Ready' ? Date.now() : order.completedAt } : order))
  const addToCart = id => setCart(current => current.some(item => item.id === id) ? current.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item) : [...current, { id, qty: 1 }])
  const changeCart = (id, qty) => setCart(current => qty < 1 ? current.filter(item => item.id !== id) : current.map(item => item.id === id ? { ...item, qty } : item))
  const saveOrder = paymentMethod => {
    if (!cart.length) return
    if (!ready) return
    const order = { number: editing?.number ?? nextNumber, channel: orderType, paymentMethod, items: cart.map(line => ({ ...line, unitPrice: priceOf(line) })), status: 'Preparing' }
    if (editing) { if (!canManageOrder(editing)) return; setOrders(current => current.map(existing => existing.id === editing.id ? { ...order, id: existing.id, time: existing.time, createdAt: existing.createdAt, shiftId: existing.shiftId, status: existing.status, completedAt: existing.completedAt } : existing)); notify('Order updated') }
    else { const createdAt = Date.now(), fresh = { ...order, id: String(Math.max(1000, ...orders.map(existing => Number(existing.id))) + 1), time: new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), createdAt, shiftId: shift.id }; setOrders(current => [fresh, ...current]); setNextNumber(nextNumber === 30 ? 1 : nextNumber + 1); notify(`Order ${nextNumber} added to the queue`) }
    setEditing(null); setCart([]); setOrderType('Dine in')
  }
  const editOrder = order => { if (!canManageOrder(order)) return; setEditing(order); setCart(order.items); setOrderType(order.channel); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const toggleShift = () => { if (ready) setShift(current => ({ ...current, open: false })); else if (shiftValid) setShift(current => ({ ...current, open: true })); else { setOpeningCash(''); setShowStartShift(true) } }
  const signOut = () => supabase?.auth.signOut()
  const closeShift = () => { if (!ready) return; setShift(current => ({ ...current, open: false, closedAt: Date.now() })); setSelectedDay(new Date()) }
  const startShift = event => { event.preventDefault(); const amount = Number(openingCash); if (!Number.isFinite(amount) || amount < 0) return; const startAt = Date.now(); setShift({ id: String(startAt), startAt, openingCash: amount, open: true }); setEditing(null); setCart([]); setOrderType('Dine in'); setShowStartShift(false) }
  const saveProduct = product => { setProducts(current => [...current, { ...product, id: Date.now() }]); setShowProduct(false); notify('Food added to your menu') }
  const updateStock = (id, value) => { setProducts(current => current.map(product => product.id === id ? { ...product, stock: value } : product)); setStockProduct(null); notify(value == null ? 'Stock tracking turned off' : 'Stock updated') }
  if (loading) return <div className="loader"><div className="loader-mark"><img src={systemLogo} alt="Foodie Hub"/></div><b>FoodieTrack V.1</b><span>Your food ordering system</span><div className="loader-track"><i /></div></div>
  if (!supabase) return <SupabaseSetup/>
  if (!authReady) return <div className="loader"><b>Connecting to Supabase…</b></div>
  if (!session) return <Auth supabase={supabase}/>
  if (!dataReady) return <div className="loader"><b>{databaseError ? 'Could not load cloud data' : 'Loading your cloud data…'}</b>{databaseError && <><span>{databaseError}</span><button className="primary-btn" onClick={() => { setDatabaseError(''); setLoadAttempt(value => value + 1) }}>Retry</button><button className="auth-switch" onClick={signOut}>Sign out</button></>}</div>

  return <div className={`app-shell ${ready ? 'shift-open' : 'shift-closed'} ${darkTheme ? 'theme-dark' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    <FluxLines className="flux-lines-backdrop" colors={darkTheme ? ['#56b9ec', '#a2e2ff', '#d8f5ff'] : ['#167eb3', '#58b3e0', '#b7e5f9']} glow={1.1} rimWidth={0.2} lineWidth={0.7} flowDirection="down" mouseInteraction clickSwirl speed={0.16} scale={0.9} turbulence={0.12} shimmer={1.2} mouseRadius={0.18} lightMode={!darkTheme} opacity={0.3} dpr={1} />
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close menu"/>}
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-icon"><Utensils size={20}/></div><div><strong>FoodieTrack</strong><span>VERSION 1.0</span></div><button className="icon-btn sidebar-close" onClick={() => setMobileNav(false)}><X size={17}/></button></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav>{nav.map(({ label, icon: Icon }) => <button key={label} disabled={!ready} onClick={() => { setPage(label); setMobileNav(false) }} className={`nav-item ${page === label ? 'nav-active' : ''}`}><Icon size={18}/><span>{label}</span>{label === 'Orders' && <i>{activeOrders.length}</i>}</button>)}</nav>
    <div className="side-bottom"><div className="profile"><button className="profile-edit" onClick={() => setShowProfile(true)} aria-label="Edit profile"><div className="profile-avatar">{session.user.user_metadata?.avatar_url ? <img src={session.user.user_metadata.avatar_url} alt="Profile"/> : <img src={systemLogo} alt="Foodie Hub logo"/>}</div><div className="profile-account">{session.user.user_metadata?.full_name ? <b>{session.user.user_metadata.full_name}</b> : <b className="profile-set-name">Set your name</b>}<span>{session.user.email}</span></div></button><button className="signout-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16}/></button></div></div>
    </aside>
    <main className="main-area">
    <header className="topbar"><div className="top-left"><button className="icon-btn sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={19}/></button><div className="crumb">FoodieTrack <span>/</span> <b>{page}</b></div></div><div className={`top-actions ${ready ? 'has-close-shift' : ''}`}>{ready && <button className="close-shift-btn" onClick={closeShift} aria-label="Close shift and tally today's sales"><CalendarDays size={15}/> Close shift</button>}<button className={`shift-toggle ${ready ? 'toggle-on' : ''}`} role="switch" aria-checked={ready} onClick={toggleShift}><i/>{ready ? 'Ready to serve' : shiftValid ? 'Resume shift' : 'Start today’s shift'}</button><button className="icon-btn notification" onClick={() => notify(lowStock.length ? `${lowStock.length} food items are low on stock` : 'No low-stock items')} aria-label="Notifications"><Bell size={18}/>{lowStock.length > 0 && <i/>}</button><motion-theme-toggle className="theme-toggle" permanent legend="Toggle dark mode"/><span className="date-label">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div></header>
      {databaseError && <div className="database-error" role="alert">Cloud database sync failed: {databaseError}</div>}
      <motion.div key={`${page}-${ready}`} className="content-area" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {!ready ? <ShiftClosed shift={shift} shiftValid={shiftValid} orders={orders} total={total} month={calendarMonth} setMonth={setCalendarMonth} onSelectDay={setSelectedDay}/> : <>
        <div className="page-heading"><div><div className="eyebrow">FOODIETRACK V.1</div><h1>{page === 'Overview' ? 'Your food business.' : page === 'Orders' ? editing ? `Edit order ${editing.number}` : 'Take an order' : page === 'Menu & stock' ? 'Your food menu' : page === 'Analytics' ? 'Your business, in numbers.' : 'Your shift'}</h1><p>{page === 'Overview' ? 'Add menu items and orders to get started.' : page === 'Orders' ? 'Tap a food to add it. Your receipt updates as you go.' : page === 'Menu & stock' ? 'Add foods and track stock where you need it.' : page === 'Analytics' ? 'Figures are based on the orders you enter.' : 'A snapshot of your ordering activity.'}</p></div>{page === 'Orders' ? <button className="outline-btn" onClick={startOrder}><Plus size={15}/> Clear order</button> : <button className="primary-btn" onClick={startOrder}><Plus size={17}/> New order</button>}</div>
        {lowStock.length > 0 && <button className="stock-alert" onClick={() => setPage('Menu & stock')}><span className="alert-icon"><AlertTriangle size={18}/></span><span><b>Stock is running low</b><small>{lowStock.map(product => product.name).join(', ')} {lowStock.length === 1 ? 'has' : 'have'} 5 or fewer in stock.</small></span><span className="alert-link">Review stock <ArrowUpRight size={14}/></span></button>}
        {page === 'Analytics' && <AnalyticsView orders={orders} completedOrders={completedOrders} total={total} sales={sales} averageOrder={averageOrder} lowStock={lowStock} popularProducts={popularProducts}/>}
        {(page === 'Overview' || page === 'Shift') && <><div className="stats-grid">
          <Stat title="Completed sales" value={money(sales)} note={`${completedOrders.length} completed orders`}/>
          <Stat title="Orders entered" value={String(orders.length)} note={`${activeOrders.length} in the queue`}/>
          <Stat title="Average completed order" value={money(averageOrder)} note="Based on completed orders"/>
          <Stat title="Items running low" value={String(lowStock.length)} note="5 or fewer in stock" alert={!!lowStock.length}/>
        </div><div className="dashboard-grid"><section className="panel sales-panel"><div className="panel-head"><div><h2>Sales summary</h2><p>Revenue from completed orders.</p></div></div><div className="sales-total"><strong>{money(sales)}</strong><span>{completedOrders.length} completed</span></div><SalesTrend orders={orders} total={total}/>{!completedOrders.length && <p className="chart-empty">Complete an order to see your sales trend.</p>}</section>
          <section className="panel queue-panel"><div className="panel-head"><div><h2>Order queue <span className="count-pill">{activeOrders.length}</span></h2><p>Orders waiting to be fulfilled.</p></div><button className="text-btn" onClick={() => setPage('Orders')}>Take orders <ArrowUpRight size={14}/></button></div><OrderList orders={activeOrders.slice(0, 4)} products={products} total={total} onStatus={updateStatus} onReceipt={setReceipt} canManage={canManageOrder} compact/></section></div>
        <section className="panel popular-panel"><div className="panel-head"><div><h2>Most ordered foods</h2><p>Based on the orders you’ve entered.</p></div><button className="text-btn" onClick={() => setPage('Menu & stock')}>View menu <ArrowUpRight size={14}/></button></div>{popularProducts.length ? <div className="favorites">{popularProducts.map(product => <div className="favorite" key={product.id}><FoodArt product={product}/><div><b>{product.name}</b><span>{product.sold} sold</span></div><strong>{money(product.price)}</strong></div>)}</div> : <div className="empty-inline">No food orders yet. Add foods and create your first order.</div>}</section></>}
        {page === 'Orders' && <><section className="pos-layout"><div className="panel menu-picker"><div className="panel-head"><div><h2>Choose foods</h2><p>{products.length} foods on your menu</p></div><button className="text-btn" onClick={() => setShowProduct(true)}><Plus size={14}/> Add food</button></div>{products.length ? <div className="pos-food-grid">{products.map((product, index) => <motion.button className="pos-food-card" key={product.id} onClick={() => addToCart(product.id)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.035 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><FoodArt product={product}/><b>{product.name}</b><span>{product.category}</span><strong>{money(product.price)}</strong><i><Plus size={15}/></i></motion.button>)}</div> : <div className="empty-state"><div><Package size={22}/></div><b>Your menu is empty</b><span>Add foods before you take an order.</span><button className="primary-btn" onClick={() => setShowProduct(true)}><Plus size={15}/> Add food</button></div>}</div>
          <aside className="panel live-receipt"><div className="panel-head"><div><h2>Order {editing?.number ?? nextNumber}</h2><p>Receipt preview</p></div><ShoppingBag size={18} className="receipt-bag"/></div><div className="order-type-toggle">{['Dine in', 'Takeout'].map(type => <button key={type} className={orderType === type ? 'order-type-active' : ''} onClick={() => setOrderType(type)}>{type}</button>)}</div><div className="live-receipt-lines">{cart.length ? cart.map(line => { const product = products.find(item => item.id === line.id); return <div className="live-receipt-line" key={line.id}><FoodArt product={product}/><div className="live-line-name"><b>{product?.name}</b><span>{money(line.unitPrice ?? product?.price)}</span></div><div className="qty-control"><button onClick={() => changeCart(line.id, line.qty - 1)} aria-label="Remove one">−</button><b>{line.qty}</b><button onClick={() => changeCart(line.id, line.qty + 1)} aria-label="Add one">+</button></div><strong>{money((line.unitPrice ?? product?.price ?? 0) * line.qty)}</strong></div> }) : <div className="receipt-empty">Tap a food to add it to this order.</div>}</div><div className="live-receipt-total"><span>Total</span><b>{money(cartTotal)}</b></div><div className="payment-actions"><button className="primary-btn submit-order" disabled={!cart.length} onClick={() => saveOrder('Cash')}>CASH</button><button className="primary-btn submit-order payment-bank" disabled={!cart.length} onClick={() => saveOrder('Bank')}>BANK</button></div></aside></section>
          <section className="panel orders-page"><div className="panel-head orders-title"><div><h2>Order queue <span className="count-pill">{orders.length}</span></h2><p>Manage open and completed orders.</p></div></div><div className="order-tools"><div className="search-box"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search order number"/></div><div className="filter-tabs">{['All', 'Preparing', 'Ready', 'Completed'].map(status => <button key={status} onClick={() => setFilter(status)} className={filter === status ? 'filter-active' : ''}>{status}</button>)}</div></div><OrderList orders={filteredOrders} products={products} total={total} onStatus={updateStatus} onReceipt={setReceipt} canManage={canManageOrder} onEdit={editOrder} onDelete={id => { setOrders(current => current.filter(order => order.id !== id || !canManageOrder(order))); notify('Order removed') }}/></section></>}
        {page === 'Menu & stock' && <section className="panel stock-page"><div className="panel-head"><div><h2>Food menu</h2><p>{products.length} foods · Stock tracking is optional</p></div><button className="primary-btn" onClick={() => setShowProduct(true)}><Plus size={16}/> Add food</button></div>{products.length ? <div className="stock-list">{products.map(product => <div className="stock-row" key={product.id}><FoodArt product={product}/><div className="stock-name"><b>{product.name}</b><span>{product.category} · {money(product.price)}</span></div><span className={`stock-qty ${product.stock != null && product.stock <= 5 ? 'qty-low' : ''}`}>{product.stock == null ? 'Not tracked' : <>{product.stock <= 5 && <AlertTriangle size={14}/>} {product.stock} in stock</>}</span><button className="outline-small" onClick={() => setStockProduct(product)}>Update stock</button></div>)}</div> : <div className="empty-state"><div><Package size={22}/></div><b>Your menu is empty</b><span>Add your first food with its name, type, price, and image or emoji.</span><button className="primary-btn" onClick={() => setShowProduct(true)}><Plus size={15}/> Add your first food</button></div>}</section>}
        {page === 'Shift' && <div className="dashboard-grid shift-grid"><section className="panel shift-card"><div className="shift-hero"><div className="shift-icon"><Clock3 size={23}/></div><div><h2>Shift activity</h2><p>Your entered orders for this session.</p></div></div><div className="shift-numbers"><div><span>Orders entered</span><b>{orders.length}</b></div><div><span>In queue</span><b>{activeOrders.length}</b></div><div><span>Completed sales</span><b>{money(sales)}</b></div></div><p className="summary-note">Shift timing and staff scheduling are not configured yet.</p></section><section className="panel"><div className="panel-head"><div><h2>Stock check</h2><p>Foods with tracked quantities of five or fewer.</p></div><button className="text-btn" onClick={() => setPage('Menu & stock')}>Open menu <ArrowUpRight size={14}/></button></div>{lowStock.length ? lowStock.map(product => <div className="check-row" key={product.id}><AlertTriangle size={15} className="qty-low"/>{product.name}<small>{product.stock} left</small></div>) : <div className="empty-inline">No low-stock foods.</div>}</section></div>}
        </>}
      </motion.div>
    </main>
    {showStartShift && <StartShiftModal value={openingCash} onChange={setOpeningCash} onClose={() => setShowStartShift(false)} onSubmit={startShift}/>}
    {selectedDay && <DaySalesModal day={selectedDay} orders={orders.filter(order => order.status === 'Completed' && order.completedAt && dateKey(order.completedAt) === dateKey(selectedDay))} total={total} onClose={() => setSelectedDay(null)}/>}
    {showProduct && <ProductModal onClose={() => setShowProduct(false)} onSave={saveProduct}/>}
    {stockProduct && <StockModal product={stockProduct} onClose={() => setStockProduct(null)} onSave={value => updateStock(stockProduct.id, value)}/>}
    {receipt && <Receipt order={receipt} products={products} total={total} onClose={() => setReceipt(null)}/>}
    {showProfile && <ProfileModal user={session.user} onClose={() => setShowProfile(false)} onSaved={user => setSession(current => current ? { ...current, user } : current)} />}
    <AnimatePresence>{toast && <motion.div key={toast} className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.16 }}><Check size={16}/>{toast}</motion.div>}</AnimatePresence>
  </div>
}

function FoodArt({ product }) { return <div className={`food-icon ${product?.color || 'blue'}`}>{product?.image ? <img src={product.image} alt=""/> : product?.emoji || '🍽️'}</div> }
function Stat({ title, value, note, alert }) { return <div className={`stat-card ${alert ? 'stat-alert' : ''}`}><div className="stat-top"><span>{title}</span></div><div className="stat-value">{value}</div><div className="stat-change"><span>{note}</span></div></div> }

function OrderList({ orders, products, total, onStatus, onReceipt, canManage = () => true, compact, onEdit, onDelete }) {
  if (!orders.length) return <div className="empty-state"><div><ShoppingBag size={22}/></div><b>No orders yet</b><span>Add orders one at a time and they’ll appear here.</span></div>
  return <div className={`order-list ${compact ? 'compact-list' : ''}`}><AnimatePresence initial={false}>{orders.map(order => { const editable = canManage(order); return <motion.div className="order-row" key={order.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.18 }}><div className="order-ticket">#{order.number}</div><div className="order-customer"><b>Order {order.number}</b><span>{order.channel} · {order.items.reduce((sum, item) => sum + item.qty, 0)} items</span></div><div className="order-items">{order.items.map((line, index) => <span key={line.id}>{line.qty}× {products.find(product => product.id === line.id)?.name || 'Food'}{index < order.items.length - 1 ? ', ' : ''}</span>)}</div><div className="order-time">{order.time}</div><strong className="order-price">{money(total(order))}</strong><span className={`status status-${order.status.toLowerCase()}`} title={!editable ? "Locked after the shift time limit" : undefined}>{order.status}</span><div className="order-buttons"><button className="icon-btn" onClick={() => onReceipt(order)} aria-label="View receipt"><Download size={16}/></button>{editable && onEdit && <button className="icon-btn" onClick={() => onEdit(order)} aria-label="Edit order"><MoreHorizontal size={17}/></button>}{editable && onDelete && <button className="icon-btn delete-btn" onClick={() => onDelete(order.id)} aria-label="Delete order"><X size={16}/></button>}{editable && order.status !== 'Completed' && <button className="next-btn" onClick={() => onStatus(order.id)}>{order.status === 'Preparing' ? 'Mark ready' : 'Complete'} <ArrowUpRight size={13}/></button>}</div></motion.div> })}</AnimatePresence></div>
}

function ProductModal({ onClose, onSave }) {
  const [name, setName] = useState(''), [type, setType] = useState(''), [price, setPrice] = useState(''), [stock, setStock] = useState(''), [emoji, setEmoji] = useState(''), [image, setImage] = useState(''), [error, setError] = useState('')
  const upload = event => { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/') || file.size > 1_000_000) { setError('Choose an image or SVG smaller than 1 MB.'); event.target.value = ''; return } const reader = new FileReader(); reader.onload = () => { setImage(String(reader.result)); setError('') }; reader.onerror = () => setError('Could not read that image. Please try another file.'); reader.readAsDataURL(file) }
  const submit = event => { event.preventDefault(); const parsedPrice = Number(price), parsedStock = stock === '' ? null : Number(stock); if (!name.trim() || !type.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0 || (parsedStock != null && (!Number.isInteger(parsedStock) || parsedStock < 0))) return setError('Enter a name, type, valid price, and optional whole number stock quantity.'); onSave({ name: name.trim(), category: type.trim(), price: parsedPrice, stock: parsedStock, emoji: image ? '' : emoji.trim(), image, color: 'blue' }) }
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><form className="order-modal product-modal" onSubmit={submit}><div className="modal-head"><div><span className="eyebrow">BUILD YOUR MENU</span><h2>Add a food</h2><p>Enter its details and choose an emoji or image.</p></div><button type="button" className="icon-btn" onClick={onClose}><X size={19}/></button></div><label className="field-label">Food name<input required value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Chicken rice"/></label><label className="field-label">Type<input required value={type} onChange={event => setType(event.target.value)} placeholder="e.g. Main dish, drink, dessert"/></label><div className="product-fields"><label className="field-label">Price<input required type="number" min="0" step="0.01" value={price} onChange={event => setPrice(event.target.value)} placeholder="0.00"/></label><label className="field-label">Stock <small>(optional)</small><input type="number" min="0" step="1" value={stock} onChange={event => setStock(event.target.value)} placeholder="Not tracked"/></label></div><label className="field-label">Emoji<input value={emoji} onChange={event => { setEmoji(event.target.value); if (event.target.value) setImage('') }} placeholder="e.g. 🍜" maxLength={8}/></label><label className="field-label upload-label"><span>Or upload an image / SVG</span><span className="upload-control"><ImagePlus size={17}/>{image ? 'Image selected' : 'Choose image'}<input type="file" accept="image/*,.svg" onChange={upload}/></span></label>{image && <div className="image-preview"><img src={image} alt="Food preview"/></div>}{error && <p className="form-error">{error}</p>}<button className="primary-btn modal-submit">Add food to menu <ArrowUpRight size={15}/></button></form></div>
}

function StockModal({ product, onClose, onSave }) {
  const [stock, setStock] = useState(product.stock == null ? '' : String(product.stock))
  const save = event => { event.preventDefault(); if (stock === '') return onSave(null); const value = Number(stock); if (!Number.isInteger(value) || value < 0) return; onSave(value) }
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><form className="order-modal stock-modal" onSubmit={save}><div className="modal-head"><div><span className="eyebrow">INVENTORY</span><h2>Update stock</h2><p>{product.name}</p></div><button type="button" className="icon-btn" onClick={onClose}><X size={19}/></button></div><label className="field-label">Quantity on hand <small>(leave blank to stop tracking)</small><input autoFocus type="number" min="0" step="1" value={stock} onChange={event => setStock(event.target.value)} placeholder="Not tracked"/></label><button className="primary-btn modal-submit">Save stock</button></form></div>
}

function Receipt({ order, products, total, onClose }) { return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><div className="receipt-card"><button className="icon-btn receipt-close" onClick={onClose}><X size={18}/></button><div className="receipt-brand"><span className="brand-icon"><Utensils size={17}/></span><b>FoodieTrack V.1</b><small>Food order receipt</small></div><div className="receipt-meta"><span>ORDER {order.number}</span><span>{order.time}</span></div><div className="receipt-payment">Payment: {order.paymentMethod || '—'}</div><div className="receipt-items">{order.items.map(line => { const product = products.find(item => item.id === line.id); return <div key={line.id}><span>{line.qty} × {product?.name || 'Food'}</span><b>{money((line.unitPrice ?? product?.price ?? 0) * line.qty)}</b></div> })}</div><div className="receipt-total"><span>Total</span><b>{money(total(order))}</b></div><div className="receipt-thanks">Thank you</div><button className="primary-btn receipt-done" onClick={onClose}><Check size={16}/> Done</button></div></div> }

export default App
