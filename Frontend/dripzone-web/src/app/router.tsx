import { createBrowserRouter } from 'react-router-dom'
import { Layout } from '../components/layout/layout'
import { CatalogPage } from '@/features/catalog/CatalogPage'
import { ProductPage } from '@/features/catalog/ProductPage'
import { ComingSoon } from '@/features/storefront/ComingSoon'
import { HomePage } from '@/features/storefront/HomePage'
import { NotFound } from '@/features/storefront/NotFound'

const comingSoon = ['brands', 'drops', 'editorial', 'about', 'contact', 'cart', 'track']

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <CatalogPage /> },
      { path: 'products/:slug', element: <ProductPage /> },
      ...comingSoon.map((path) => ({ path, element: <ComingSoon /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
])
