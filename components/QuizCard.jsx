'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatDateTime } from '@/lib/datetime';

export default function QuizCard({ quiz, isPractice }) {
  const isExam = quiz.type === 'Mock Examination';
  const [copyState, setCopyState] = useState('idle'); // idle | copied | failed
  const copied = copyState === 'copied';
  const failed = copyState === 'failed';

  let borderColor = 'var(--blue)';
  let tagBg = 'var(--sky)';
  let tagColor = 'var(--blue)';
  let icon = '📝';

  if (isExam) {
    borderColor = 'var(--red)';
    tagBg = 'var(--redbg)';
    tagColor = 'var(--red)';
    icon = '🎓';
  } else if (isPractice) {
    borderColor = 'var(--green)';
    tagBg = 'var(--greenbg)';
    tagColor = 'var(--green)';
    icon = '💡';
  }

  // Fallback if examId is missing
  const quizLink = quiz.examId 
    ? `/quiz/${quiz.examId}` 
    : `/quiz/${encodeURIComponent(quiz.title)}`;

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = `${window.location.origin}${quizLink}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    setTimeout(() => setCopyState('idle'), 2000);
  };

  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '12px',
      border: '1px solid var(--line)', borderRadius: 10,
      borderLeft: `4px solid ${borderColor}`,
      background: 'var(--paper)',
      gap: 12,
    }}>
      <Link href={quizLink} prefetch={true} style={{ flex: 1, textDecoration: 'none', color: 'inherit' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <span className="tag" style={{ background: tagBg, color: tagColor }}>
            {icon} {quiz.type}
          </span>
          <span className="note" style={{ fontWeight: 700 }}>{quiz.topic}</span>
        </div>
        <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>{quiz.title}</h3>
        {quiz.date && (
          <div className="note" style={{ marginTop: 4, fontWeight: 600 }}>
            🕒 {formatDateTime(quiz.date)}
          </div>
        )}
      </Link>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ textAlign: 'right', minWidth: 60 }}>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--navy)' }}>{quiz.count}</div>
          <div className="note" style={{ fontSize: '.75rem', textTransform: 'uppercase' }}>{quiz.count === 1 ? 'Item' : 'Items'}</div>
        </div>
        <button
          onClick={handleCopy}
          title={copied ? 'Copied!' : failed ? 'Could not copy. Copy the link from the address bar instead.' : 'Copy link'}
          aria-label={copied ? 'Link copied' : failed ? 'Could not copy link' : 'Copy link'}
          style={{
            background: copied ? 'var(--greenbg)' : failed ? 'var(--redbg)' : 'var(--bg)',
            border: '1px solid var(--line)',
            borderRadius: 8,
            minWidth: 44,
            minHeight: 44,
            padding: '6px 10px',
            cursor: 'pointer',
            fontSize: '0.9rem',
            color: copied ? 'var(--green)' : failed ? 'var(--red)' : 'var(--muted)',
          }}
        >
          {copied ? '✓' : failed ? '✗' : '🔗'}
        </button>
      </div>
    </div>
  );
}
