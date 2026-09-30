import type { ReactNode } from 'react';

interface ToolTemplateProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export default function ToolTemplate({ eyebrow, title, description, children }: ToolTemplateProps) {
  return (
    <section className="tool-template" aria-labelledby="tool-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id="tool-heading">{title}</h2>
      <p className="lede">{description}</p>
      {children}
    </section>
  );
}
