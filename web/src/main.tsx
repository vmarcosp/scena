import { createRoot } from 'react-dom/client'
import { CatalogApp } from './catalog/catalog-app'
import { ReviewApp } from './review/review-app'
import './theme.css'

const isReview = location.pathname.startsWith('/reviews/')
createRoot(document.getElementById('root')!).render(isReview ? <ReviewApp /> : <CatalogApp />)
