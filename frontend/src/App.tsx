import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './layouts/AppShell';
import { HomePage } from './pages/HomePage';
import { NotFoundPage, PlaceholderPage } from './pages/PlaceholderPage';
import { ThemeProvider } from './theme/ThemeProvider';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="events" element={<PlaceholderPage section="events" />} />
            <Route path="events/:id" element={<PlaceholderPage section="events" />} />
            <Route path="login" element={<PlaceholderPage section="login" />} />
            <Route path="register" element={<PlaceholderPage section="register" />} />
            <Route path="my-tickets" element={<PlaceholderPage section="tickets" />} />
            <Route path="admin" element={<PlaceholderPage section="admin" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
