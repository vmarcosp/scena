import { createRoot } from 'react-dom/client'
import { CatalogApp } from './catalog/catalog-app'
import { ReviewApp } from './review/review-app'
import { ReviewTheme } from './ui/review-theme'
import './theme.css'

const isReview = location.pathname.startsWith('/reviews/')
createRoot(document.getElementById('root')!).render(<ReviewTheme>{isReview ? <ReviewApp /> : <CatalogApp />}</ReviewTheme>)
