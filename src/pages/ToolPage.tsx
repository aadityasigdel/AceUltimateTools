import { Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getToolById } from '../tools/registry';

export default function ToolPage() {
  const { id = '' } = useParams();
  const tool = getToolById(id);

  if (!tool) return <p>Tool not found.</p>;

  const Component = tool.component;
  return (
    <main>
      <Link to="/">← All tools</Link>
      <h1>{tool.name}</h1>
      <Suspense fallback={<p role="status">Loading tool…</p>}>
        <Component />
      </Suspense>
    </main>
  );
}
