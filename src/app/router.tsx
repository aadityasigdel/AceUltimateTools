import { createBrowserRouter } from 'react-router-dom';
import AppShell from './AppShell';
import Home from '../pages/Home';
import NotFound from '../pages/NotFound';
import ToolPage from '../pages/ToolPage';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/tools/:id', element: <ToolPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
