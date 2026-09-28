import { Link } from 'react-router-dom';
import { tools } from '../tools/registry';

export default function Home() {
  return (
    <main>
      <p className="eyebrow">Privacy-first utilities</p>
      <h1>Ultimate Web Tools</h1>
      <p className="lede">Convert, edit, and transform files directly in your browser.</p>
      <section className="tool-grid" aria-labelledby="available-tools-heading">
        <h2 id="available-tools-heading" className="sr-only">
          Available tools
        </h2>
        {tools
          .filter((tool) => tool.id !== 'template')
          .map((tool) => {
            const Icon = tool.icon;
            return (
              <Link className="tool-card" to={`/tools/${tool.id}`} key={tool.id}>
                <Icon aria-hidden="true" size={24} />
                <strong>{tool.name}</strong>
                <span>{tool.description}</span>
              </Link>
            );
          })}
      </section>
    </main>
  );
}
