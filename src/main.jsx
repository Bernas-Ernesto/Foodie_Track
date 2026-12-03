import React from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { Analytics } from '@vercel/analytics/react'
import App from './App.jsx'
import './style.css'
import './pos.css'
import './theme.css'
import './branding.css'
import './responsive.css'

createRoot(document.getElementById('root')).render(<React.StrictMode><MotionConfig reducedMotion="user"><App /><Analytics /></MotionConfig></React.StrictMode>)
