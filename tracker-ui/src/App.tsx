import NotFoundPage from './pages/NotFoundPage'
import EditRecordPage from './pages/EditRecordPage'
import RecordDetailPage from './pages/RecordDetailPage'
import NewRecordPage from './pages/NewRecordPage'
import { Navigate, Route, Routes } from 'react-router-dom'
import RecordsPage from './pages/RecordsPage'



function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/records" replace />} />
      <Route path="/records" element={<RecordsPage />} />
      <Route path="/records/new" element={<NewRecordPage />} />
      <Route path="/records/:id" element={<RecordDetailPage />} />
      <Route path="/records/:id/edit" element={<EditRecordPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default App
