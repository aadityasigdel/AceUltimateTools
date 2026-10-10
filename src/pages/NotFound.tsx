import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main id="main-content">
      <h1>Page not found</h1>
      <p className="lede">The page you requested does not exist.</p>
      <Link className="text-link" to="/">
        Return to all tools
      </Link>
    </main>
  );
}
