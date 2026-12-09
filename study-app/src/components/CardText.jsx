import { useEffect, useId, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Renders card text (question, answer, memory, diagram) as Markdown, with
// GitHub-style tables. A fenced ```mermaid block is drawn as a diagram.
export default function CardText({ text, className }) {
  if (!text) return null;
  return (
    <div className={`card-text ${className || ''}`}>
      <Markdown remarkPlugins={[remarkGfm]} components={{ code: Code }}>
        {text}
      </Markdown>
    </div>
  );
}

function Code({ className, children, ...rest }) {
  if (/\blanguage-mermaid\b/.test(className || '')) {
    return <Mermaid chart={String(children).trim()} />;
  }
  return (
    <code className={className} {...rest}>
      {children}
    </code>
  );
}

// Mermaid is large, so it's only downloaded the first time a card actually
// contains a diagram.
let mermaidPromise = null;
function loadMermaid() {
  mermaidPromise ||= import('mermaid').then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' });
    return mermaid;
  });
  return mermaidPromise;
}

function Mermaid({ chart }) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const [svg, setSvg] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setSvg(null);
    setError(null);
    loadMermaid()
      .then((mermaid) => mermaid.render(id, chart))
      .then(({ svg: rendered }) => !cancelled && setSvg(rendered))
      .catch((err) => !cancelled && setError(err.message || String(err)));
    return () => {
      cancelled = true;
    };
  }, [id, chart]);

  if (error) {
    return <pre className="mermaid-error">Diagram error: {error}</pre>;
  }
  if (!svg) return <div className="hint">Loading diagram…</div>;
  // The SVG comes from mermaid with securityLevel 'strict' (no scripts or
  // click handlers), rendered from our own deck files.
  return <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: svg }} />;
}
