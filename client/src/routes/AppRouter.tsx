import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GamePage } from '../pages/GamePage.tsx'
import { HomePage } from '../pages/HomePage.tsx'
import { LobbyPage } from '../pages/LobbyPage.tsx'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/room/:code" element={<LobbyPage />} />
        <Route path="/room/:code/game" element={<GamePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
