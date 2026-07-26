interface ScoreBadgeProps {
  score: number;
}

export function ScoreBadge({ score }: ScoreBadgeProps) {
  const tone = score >= 75 ? 'great' : score >= 55 ? 'good' : 'low';
  return (
    <span className={`score-badge score-${tone}`}>
      <strong>{score}</strong>
      <small>/100</small>
    </span>
  );
}
