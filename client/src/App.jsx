import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AdminPortalLayout } from './components/layout/AdminPortalLayout.jsx';
import { AdminRoute } from './components/layout/AdminRoute.jsx';
import { ErrorBoundary } from './components/layout/ErrorBoundary.jsx';
import { PageLayout } from './components/layout/PageLayout.jsx';
import { ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { TableSkeleton } from './components/skeletons/TableSkeleton.jsx';
import { Browse } from './pages/Browse.jsx';
import { ClaimDetail } from './pages/ClaimDetail.jsx';
import { ClaimNew } from './pages/ClaimNew.jsx';
import { EditItem } from './pages/EditItem.jsx';
import { ForgotPassword } from './pages/ForgotPassword.jsx';
import { Home } from './pages/Home.jsx';
import { ItemDetail } from './pages/ItemDetail.jsx';
import { Login } from './pages/Login.jsx';
import { MyActivity } from './pages/MyActivity.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { Privacy } from './pages/Privacy.jsx';
import { Register } from './pages/Register.jsx';
import { ReportItem } from './pages/ReportItem.jsx';
import { ResetPassword } from './pages/ResetPassword.jsx';
import { Settings } from './pages/Settings.jsx';
import { Terms } from './pages/Terms.jsx';

const Admin = lazy(() =>
  import('./pages/Admin.jsx').then((mod) => ({ default: mod.Admin }))
);
const AdminClaimReview = lazy(() =>
  import('./pages/AdminClaimReview.jsx').then((mod) => ({ default: mod.AdminClaimReview }))
);
const AdminLogin = lazy(() =>
  import('./pages/AdminLogin.jsx').then((mod) => ({ default: mod.AdminLogin }))
);

export default function App() {
  useEffect(() => {
    try {
      window.sessionStorage.removeItem('campuslost:chunk-reload');
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <ErrorBoundary>
      <Routes>
      <Route
        path="/admin/login"
        element={
          <Suspense fallback={null}>
            <AdminLogin />
          </Suspense>
        }
      />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <Suspense
              fallback={
                <AdminPortalLayout activeSection="dashboard">
                  <TableSkeleton rows={6} />
                </AdminPortalLayout>
              }
            >
              <Admin />
            </Suspense>
          </AdminRoute>
        }
      />
      <Route
        path="/admin/claims/:id"
        element={
          <AdminRoute>
            <Suspense
              fallback={
                <AdminPortalLayout activeSection="claims">
                  <TableSkeleton rows={6} />
                </AdminPortalLayout>
              }
            >
              <AdminClaimReview />
            </Suspense>
          </AdminRoute>
        }
      />

      <Route element={<PageLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/browse" element={<Browse />} />
        <Route path="/items/:id" element={<ItemDetail />} />
        <Route
          path="/items/:id/edit"
          element={
            <ProtectedRoute>
              <EditItem />
            </ProtectedRoute>
          }
        />
        <Route
          path="/items/:id/claim"
          element={
            <ProtectedRoute>
              <ClaimNew />
            </ProtectedRoute>
          }
        />
        <Route
          path="/report/lost"
          element={
            <ProtectedRoute>
              <ReportItem type="lost" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/report/found"
          element={
            <ProtectedRoute>
              <ReportItem type="found" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/me"
          element={
            <ProtectedRoute>
              <MyActivity />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/claims/:id"
          element={
            <ProtectedRoute>
              <ClaimDetail />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      </Routes>
    </ErrorBoundary>
  );
}
