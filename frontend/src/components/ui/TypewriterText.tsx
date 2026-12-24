import React, { useEffect, useState } from 'react';

interface TypewriterTextProps {
  phrases: string[];
  className?: string;
  typingSpeedMs?: number;
  deletingSpeedMs?: number;
  pauseMs?: number;
}

/**
 * Elegant slow typewriter loop that preserves the first full phrase on initial mount
 * (immediate readability + accessibility + test compatibility), then pauses, deletes,
 * and cycles gracefully through supporting taglines.
 */
export const TypewriterText: React.FC<TypewriterTextProps> = ({
  phrases,
  className = '',
  typingSpeedMs = 68,
  deletingSpeedMs = 38,
  pauseMs = 2800,
}) => {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState(phrases[0] || '');
  const [phase, setPhase] = useState<'pausing' | 'deleting' | 'typing'>('pausing');

  useEffect(() => {
    if (phrases.length <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setText(phrases[0]);
      return;
    }

    const current = phrases[index] || '';
    let timer = 0;

    if (phase === 'pausing') {
      timer = window.setTimeout(() => setPhase('deleting'), pauseMs);
    } else if (phase === 'deleting') {
      if (text.length > 0) {
        timer = window.setTimeout(() => setText(text.slice(0, -1)), deletingSpeedMs);
      } else {
        setIndex((i) => (i + 1) % phrases.length);
        setPhase('typing');
      }
    } else {
      if (text.length < current.length) {
        timer = window.setTimeout(() => setText(current.slice(0, text.length + 1)), typingSpeedMs);
      } else {
        setPhase('pausing');
      }
    }

    return () => window.clearTimeout(timer);
  }, [text, phase, index, phrases, typingSpeedMs, deletingSpeedMs, pauseMs]);

  return (
    <span className={`inline-block ${className}`}>
      <span>{text}</span>
      <span
        aria-hidden="true"
        className="ml-typewriter-cursor ml-1 inline-block h-[0.88em] w-[3px] translate-y-[0.08em] rounded-full bg-current opacity-80"
      />
    </span>
  );
};
