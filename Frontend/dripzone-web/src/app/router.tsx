import { createBrowserRouter } from 'react-router-dom'
import { Layout } from '../components/layout/layout'
import { CatalogPage } from '@/features/catalog/CatalogPage'
import { ProductPage } from '@/features/catalog/ProductPage'
import { ComingSoon } from '@/features/storefront/ComingSoon'
import { BrandsDirectoryPage } from '@/features/storefront/BrandsDirectoryPage'
import { DropsPage } from '@/features/storefront/DropsPage'
import { HomePage } from '@/features/storefront/HomePage'
import { NotFound } from '@/features/storefront/NotFound'
import { ControlLayout } from '@/features/control/ControlLayout'
import { LoginPage } from '@/features/control/LoginPage'
import { OverviewPage } from '@/features/control/OverviewPage'
import { RequireOwner } from '@/features/control/auth/RequireOwner'
import { ProductsPage } from '@/features/control/catalog/ProductsPage'
import { CategoriesPage } from '@/features/control/catalog/CategoriesPage'
import { BrandsPage } from '@/features/control/catalog/BrandsPage'
import { InventoryPage } from '@/features/control/inventory/InventoryPage'
import { SuppliersPage } from '@/features/control/operations/SuppliersPage'
import { ProcurementPage } from '@/features/control/operations/ProcurementPage'
import { OrdersPage } from '@/features/control/operations/OrdersPage'
import { CustomersPage } from '@/features/control/operations/CustomersPage'
import { DeliveriesPage } from '@/features/control/operations/DeliveriesPage'
import { ArchivePage } from '@/features/control/operations/ArchivePage'
import { NotificationsPage } from '@/features/control/operations/NotificationsPage'
import { AuditPage } from '@/features/control/operations/AuditPage'
import { PaymentsPage } from '@/features/control/operations/PaymentsPage'
import { FinancePage } from '@/features/control/operations/FinancePage'
import { MarketingPage } from '@/features/control/operations/MarketingPage'
import { StudioPage } from '@/features/control/operations/StudioPage'
import { SettingsPage } from '@/features/control/operations/SettingsPage'
import { CartPage } from '@/features/cart/CartPage'
import { CheckoutPage } from '@/features/cart/CheckoutPage'
import { EditorialPage } from '@/features/storefront/EditorialPage'
import { AboutPage } from '@/features/storefront/AboutPage'
import { ContactPage } from '@/features/storefront/ContactPage'
import { WishlistPage } from '@/features/wishlist/WishlistPage'

const comingSoon = ['track']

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
          { path: 'orders', element: <OrdersPage /> },
          { path: 'products', element: <ProductsPage /> },
          { path: 'categories', element: <CategoriesPage /> },
          { path: 'brands', element: <BrandsPage /> },
          { path: 'inventory', element: <InventoryPage /> },
          { path: 'suppliers', element: <SuppliersPage /> },
          { path: 'procurement', element: <ProcurementPage /> },
          { path: 'clients', element: <CustomersPage /> },
          { path: 'payments', element: <PaymentsPage /> },
          { path: 'deliveries', element: <DeliveriesPage /> },
          { path: 'finance', element: <FinancePage /> },
          { path: 'marketing', element: <MarketingPage /> },
          { path: 'studio', element: <StudioPage /> },
          { path: 'archive', element: <ArchivePage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'audit', element: <AuditPage /> },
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
      { path: 'cart', element: <CartPage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'editorial', element: <EditorialPage /> },
      { path: 'brands', element: <BrandsDirectoryPage /> },
      { path: 'drops', element: <DropsPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'contact', element: <ContactPage /> },
      ...comingSoon.map((path) => ({ path, element: <ComingSoon /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
])
