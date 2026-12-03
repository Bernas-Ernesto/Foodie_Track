import React from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { preloadCSS } from 'motion-components/preload'
import 'motion-components/motion-theme-toggle'
import { Analytics } from '@vercel/analytics/react'
import App from './App.jsx'
import './style.css'
import './pos.css'
import './theme.css'
import './branding.css'
import './responsive.css'
import './dark-mode.css'

const motionStyles = document.createElement('style')
motionStyles.textContent = preloadCSS
document.head.appendChild(motionStyles)

createRoot(document.getElementById('root')).render(<React.StrictMode><MotionConfig reducedMotion="user"><App /><Analytics /></MotionConfig></React.StrictMode>)
