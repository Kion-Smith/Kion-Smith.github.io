import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDeck } from '../lib/useDeck';
import { buildStudyQueue } from '../lib/srs';
import { recordAnswer } from '../lib/storage';
import CardText from '../components/CardText';

const STOPWORDS = new Set(
  'the a an and or of to in on for with is are was be by it its that this what which why how when does do can from as at into than then there their they you your not no'.split(' '),
);

function tokens(text) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  );
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

// Wrong options for a multiple-choice question. Cards may carry hand-written
// `distractors` (plausible wrong answers); otherwise borrow answers from the
// cards most similar to this one, so the options stay on-topic instead of
// being obviously unrelated.
function pickDistractors(allCards, correctCard, count) {
  if (Array.isArray(correctCard.distractors) && correctCard.distractors.length >= count) {
    return shuffle(correctCard.distractors)
      .slice(0, count)
      .map((answer, i) => ({ id: `${correctCard.id}::d${i}`, answer }));
  }

  const target = tokens(`${correctCard.question} ${correctCard.answer}`);
  const targetLen = correctCard.answer.length;
  const scored = allCards
    .filter((c) => c.id !== correctCard.id && c.answer !== correctCard.answer)
    .map((c) => {
      const words = tokens(`${c.question} ${c.answer}`);
      let overlap = 0;
      for (const w of words) if (target.has(w)) overlap += 1;
      const lengthPenalty = Math.abs(c.answer.length - targetLen) / Math.max(targetLen, 1);
      return { card: c, score: overlap - lengthPenalty };
    })
    .sort((a, b) => b.score - a.score);

  const pool = scored.slice(0, count * 2).map((s) => s.card);
  return shuffle(pool).slice(0, count);
}

export default function StudyLearn() {
  const { deckPath, deck, error } = useDeck();

  if (error) return <div className="banner error">Couldn't load this deck: {error}</div>;
  if (!deck) return <p className="hint">Loading deck…</p>;

  return <LearnSession deckPath={deckPath} deck={deck} />;
}

function LearnSession({ deckPath, deck }) {
  const queue = useMemo(() => buildStudyQueue(deck.cards, deckPath), [deck, deckPath]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ correct: 0, incorrect: 0 });
  const [revealed, setRevealed] = useState(null); // { correct: bool, picked: id }

  const card = queue[index];
  // Every question is multiple choice: the right answer plus up to three
  // wrong ones (fewer only if the deck itself has fewer than four cards).
  const choices = useMemo(() => {
    if (!card) return [];
    const distractors = pickDistractors(deck.cards, card, 3);
    return shuffle([...distractors, card]);
  }, [card, deck.cards]);

  if (queue.length === 0) {
    return (
      <div className="empty-state">
        <h2>Nothing to study</h2>
        <p>Every card in this deck is currently mastered.</p>
        <Link to={`/deck/${encodeURIComponent(deckPath)}`} className="btn">
          Back to deck
        </Link>
      </div>
    );
  }

  if (index >= queue.length) {
    const total = score.correct + score.incorrect;
    return (
      <div className="session-summary panel">
        <h2>Session complete</h2>
        <div className="score">
          {score.correct}/{total}
        </div>
        <div className="btn-row" style={{ justifyContent: 'center', marginTop: '1rem' }}>
          <Link to={`/deck/${encodeURIComponent(deckPath)}`} className="btn primary">
            Back to deck
          </Link>
        </div>
      </div>
    );
  }

  const next = () => {
    setRevealed(null);
    setIndex((i) => i + 1);
  };

  return (
    <div className="flashcard-stage">
      <div className="progress-bar" style={{ width: '100%', maxWidth: 560 }}>
        <div className="fill" style={{ width: `${(index / queue.length) * 100}%` }} />
      </div>
      <p className="hint">
        {index + 1} / {queue.length}
      </p>
      <div className="flashcard-face" style={{ position: 'static', minHeight: 'auto', width: '100%', maxWidth: 560 }}>
        <CardText text={card.question} />
      </div>

      <div className="choice-list">
        {choices.map((choice) => {
          let cls = 'choice';
          if (revealed) {
            if (choice.id === card.id) cls += ' correct';
            else if (revealed.picked === choice.id) cls += ' incorrect';
          }
          return (
            <button
              key={choice.id}
              className={cls}
              disabled={!!revealed}
              onClick={() => {
                const correct = choice.id === card.id;
                setRevealed({ correct, picked: choice.id });
                recordAnswer(deckPath, card.id, correct);
                setScore((s) => ({
                  correct: s.correct + (correct ? 1 : 0),
                  incorrect: s.incorrect + (correct ? 0 : 1),
                }));
              }}
            >
              <CardText text={choice.answer} />
            </button>
          );
        })}
      </div>
      {revealed && card.diagram && <CardText text={card.diagram} className="diagram panel-diagram" />}
      {revealed && card.memory && <CardText text={`💡 ${card.memory}`} className="memory" />}

      {revealed && (
        <div className="btn-row">
          <button className="btn primary" onClick={next}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
