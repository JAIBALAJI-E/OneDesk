import { Route, Routes } from 'react-router-dom';
import { AppLayout, ProtectedRoute, PublicOnlyRoute } from './components/Layout';
import { EmptyState } from './components/common';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import GroupDetailPage from './pages/expenses/GroupDetailPage';
import GroupsPage from './pages/expenses/GroupsPage';
import PortfolioPage from './pages/portfolio/PortfolioPage';
import ResumePage from './pages/portfolio/ResumePage';
import SnippetsPage from './pages/snippets/SnippetsPage';
import StudyPage from './pages/study/StudyPage';

function NotFound() {
  return (
    <div className="page">
      <EmptyState icon="?" title="Page not found" action={<a href="/" className="btn btn--primary">Go home</a>}>
        The page you were looking for doesn&apos;t exist.
      </EmptyState>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        {/* Resume sits outside the app shell so it prints cleanly */}
        <Route path="/portfolio/resume" element={<ResumePage />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/expenses" element={<GroupsPage />} />
          <Route path="/expenses/:id" element={<GroupDetailPage />} />
          <Route path="/snippets" element={<SnippetsPage />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
