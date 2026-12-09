import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchManifest } from '../lib/deckLoader';
import { isSectionOpen, setSectionOpen } from '../lib/storage';

export default function Home() {
  const [manifest, setManifest] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchManifest()
      .then(setManifest)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="banner error">
        Couldn't load the deck list: {error}. If you just added decks, the
        manifest may not have regenerated yet.
      </div>
    );
  }

  if (!manifest) {
    return <p className="hint">Loading decks…</p>;
  }

  if (!manifest.decks || manifest.decks.length === 0) {
    return (
      <div className="empty-state">
        <h2>No decks yet</h2>
        <p>Add a JSON deck file under /decks to get started.</p>
      </div>
    );
  }

  const bySubject = groupBy(manifest.decks, (d) => d.subject || 'General');

  return (
    <div>
      {Object.entries(bySubject).map(([subject, decks]) => {
        // Decks can set a "group" (e.g. Midterm / Final) to nest them under a
        // second collapsible level; ungrouped decks sit directly in the subject.
        const byGroup = Object.entries(groupBy(decks, (d) => d.group || '')).sort(([a], [b]) =>
          a.localeCompare(b),
        );
        return (
          <Section key={subject} id={subject} title={subject} decks={decks} className="subject-section" defaultOpen>
            {byGroup.map(([group, groupDecks]) =>
              group ? (
                <Section
                  key={group}
                  id={`${subject}/${group}`}
                  title={group}
                  decks={groupDecks}
                  className="group-section"
                >
                  <DeckGrid decks={groupDecks} />
                </Section>
              ) : (
                <DeckGrid key="ungrouped" decks={groupDecks} />
              ),
            )}
          </Section>
        );
      })}
    </div>
  );
}

// Collapsible section that remembers whether it was left open, so coming
// back from a deck doesn't collapse everything again.
function Section({ id, title, decks, className, defaultOpen = false, children }) {
  const [initiallyOpen] = useState(() => isSectionOpen(id, defaultOpen));
  const cardCount = decks.reduce((sum, d) => sum + d.cardCount, 0);
  return (
    <details
      className={`section ${className}`}
      open={initiallyOpen}
      onToggle={(e) => setSectionOpen(id, e.currentTarget.open)}
    >
      <summary>
        {title}
        <span className="count">
          {decks.length} decks · {cardCount} cards
        </span>
      </summary>
      {children}
    </details>
  );
}

function DeckGrid({ decks }) {
  return (
    <div className="deck-grid">
      {decks.map((deck) => (
        <Link key={deck.path} to={`/deck/${encodeURIComponent(deck.path)}`} className="deck-tile">
          <h3>{deck.title}</h3>
          <div className="meta">{deck.cardCount} cards</div>
        </Link>
      ))}
    </div>
  );
}

function groupBy(items, keyFn) {
  const out = {};
  for (const item of items) {
    const key = keyFn(item);
    (out[key] ||= []).push(item);
  }
  return out;
}
