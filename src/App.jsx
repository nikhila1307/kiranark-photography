import { Routes, Route } from 'react-router-dom'

import AdminRoutes from './admin/routes/AdminRoutes'
import HomePage from './public/pages/HomePage'
import StoryPage from './public/pages/StoryPage'
import GalleryPage from './public/pages/GalleryPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/stories/:storyId" element={<StoryPage />} />
      <Route path="/galleries/:galleryId" element={<GalleryPage />} />
      <Route path="/admin/*" element={<AdminRoutes />} />
    </Routes>
  )
}
