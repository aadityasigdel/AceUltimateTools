import { Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import ErrorBoundary from '../core/components/ErrorBoundary';
import LoadingState from '../core/components/LoadingState';
import { getToolById } from '../tools/registry';

export default function ToolPage() {
  const { id = '' } = useParams();
  const tool = getToolById(id);

  if (!tool) {
    return (
      <main id="main-content">
        <h1>Tool unavailable</h1>
        <p className="lede">This tool is missing or could not be registered.</p>
        <Link className="text-link" to="/">
          Return to all tools
        </Link>
      </main>
    );
  }

  const Component = tool.component;
  return (
    <main
      className={
        tool.id === 'image-converter' || tool.id === 'image-collage'
          ? 'tool-page tool-page-wide'
          : 'tool-page'
      }
      id="main-content"
    >
      <Link className="back-link" to="/">
        <ArrowLeft aria-hidden="true" size={17} />
        <span>All tools</span>
      </Link>
      <h1>{tool.name}</h1>
      <ErrorBoundary
        fallback={
          <div className="status-panel status-panel-error" role="alert">
            <strong>{tool.name} could not be loaded or run.</strong>
            <p>Return to the tool catalog and try another tool.</p>
            <Link className="text-link" to="/">
              Return to all tools
            </Link>
          </div>
        }
      >
        <Suspense fallback={<LoadingState label={`Loading ${tool.name}`} />}>
          <Component />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
