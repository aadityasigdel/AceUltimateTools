import { Route, Routes } from 'react-router-dom';
import Home from '../pages/Home';
import NotFound from '../pages/NotFound';
import ToolPage from '../pages/ToolPage';

export function Router() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/tools/:id" element={<ToolPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
