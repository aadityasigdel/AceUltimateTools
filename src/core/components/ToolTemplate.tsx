import type { ReactNode } from 'react';

interface ToolTemplateProps {
  label: string;
  title: string;
  description: string;
  children: ReactNode;
}

export default function ToolTemplate({ label, title, description, children }: ToolTemplateProps) {
  return (
    <section className="tool-template" aria-labelledby="tool-heading">
      <div className="tool-template-heading">
        <h2 id="tool-heading">{title}</h2>
        <span className="tool-template-label">{label}</span>
      </div>
      <p className="lede">{description}</p>
      {children}
    </section>
  );
}
