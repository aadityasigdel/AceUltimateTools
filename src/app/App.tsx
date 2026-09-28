import { BrowserRouter } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Router } from './router';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header>
          <Link className="brand" to="/">
            🧰 Ultimate Web Tools
          </Link>
        </header>
        <Router />
      </div>
    </BrowserRouter>
  );
}
