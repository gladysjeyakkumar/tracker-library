import { Navigate, Route, Routes } from 'react-router-dom'
import { getToken } from './api/request'

import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import EditRecordPage from './pages/EditRecordPage'
import RecordDetailPage from './pages/RecordDetailPage'
import NewRecordPage from './pages/NewRecordPage'
import RecordsPage from './pages/RecordsPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!getToken()) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={<Navigate to="/records" replace />}
      />

      <Route
        path="/records"
        element={
          <ProtectedRoute>
            <RecordsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/records/new"
        element={
          <ProtectedRoute>
            <NewRecordPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/records/:id"
        element={
          <ProtectedRoute>
            <RecordDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/records/:id/edit"
        element={
          <ProtectedRoute>
            <EditRecordPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default App