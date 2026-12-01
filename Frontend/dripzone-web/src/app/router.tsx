import { createBrowserRouter } from 'react-router-dom'
import { Layout } from '../components/layout/layout'
import { CatalogPage } from '@/features/catalog/CatalogPage'
import { ProductPage } from '@/features/catalog/ProductPage'
import { ComingSoon } from '@/features/storefront/ComingSoon'
import { HomePage } from '@/features/storefront/HomePage'
import { NotFound } from '@/features/storefront/NotFound'
import { ControlLayout } from '@/features/control/ControlLayout'
import { LoginPage } from '@/features/control/LoginPage'
import { ModulePlaceholder } from '@/features/control/ModulePlaceholder'
import { OverviewPage } from '@/features/control/OverviewPage'
import { RequireOwner } from '@/features/control/auth/RequireOwner'

const comingSoon = ['brands', 'drops', 'editorial', 'about', 'contact', 'cart', 'track']

export const router = createBrowserRouter([
  { path: 'control/login', element: <LoginPage /> },
  {
    element: <RequireOwner />,
    children: [
      {
        path: 'control',
        element: <ControlLayout />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: 'overview', element: <OverviewPage /> },
          { path: 'orders', element: <ModulePlaceholder /> },
          { path: 'products', element: <ModulePlaceholder /> },
          { path: 'categories', element: <ModulePlaceholder /> },
          { path: 'brands', element: <ModulePlaceholder /> },
          { path: 'inventory', element: <ModulePlaceholder /> },
          { path: 'suppliers', element: <ModulePlaceholder /> },
          { path: 'procurement', element: <ModulePlaceholder /> },
          { path: 'clients', element: <ModulePlaceholder /> },
          { path: 'payments', element: <ModulePlaceholder /> },
          { path: 'deliveries', element: <ModulePlaceholder /> },
          { path: 'finance', element: <ModulePlaceholder /> },
          { path: 'marketing', element: <ModulePlaceholder /> },
          { path: 'studio', element: <ModulePlaceholder /> },
          { path: 'archive', element: <ModulePlaceholder /> },
          { path: 'notifications', element: <ModulePlaceholder /> },
          { path: 'settings', element: <ModulePlaceholder /> },
          { path: 'audit', element: <ModulePlaceholder /> },
        ],
      },
    ],
  },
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
