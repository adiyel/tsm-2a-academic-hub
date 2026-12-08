import { Fragment } from 'react';

// Turns the plain text an admin types into readable paragraphs:
//   blank line      -> new paragraph
//   single new line -> line break
//   "- item" / "• item" / "* item"  -> bullet list
//   "1. item" / "1) item"           -> numbered list
//   **bold** and http(s) links      -> formatted
// Everything is built as React elements, so nothing the admin types can inject HTML.

const TOKEN = /(\*\*[^*\n]+\*\*|https?:\/\/[^\s<]+)/g;
const BULLET = /^\s*[-•*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

function Inline({ text }) {
  const parts = text.split(TOKEN);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (/^https?:\/\//.test(part)) {
      // Keep sentence punctuation after a link outside of it.
      const trailing = part.match(/[.,;:!?)\]"']+$/)?.[0] || '';
      const href = trailing ? part.slice(0, -trailing.length) : part;
      return (
        <Fragment key={i}>
          <a href={href} target="_blank" rel="noopener noreferrer nofollow">{href}</a>
          {trailing}
        </Fragment>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function parseBlock(block, blockIndex) {
  const out = [];
  let lines = [];
  let list = null; // { ordered, items }

  const flushLines = () => {
    if (!lines.length) return;
    out.push(
      <p key={`p-${blockIndex}-${out.length}`}>
        {lines.map((line, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            <Inline text={line} />
          </Fragment>
        ))}
      </p>
    );
    lines = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? 'ol' : 'ul';
    out.push(
      <Tag key={`l-${blockIndex}-${out.length}`}>
        {list.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}
      </Tag>
    );
    list = null;
  };

  for (const line of block.split('\n')) {
    const bullet = line.match(BULLET);
    const numbered = line.match(NUMBERED);
    if (bullet || numbered) {
      flushLines();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet || numbered)[1]);
    } else {
      flushList();
      lines.push(line.trimEnd());
    }
  }
  flushLines();
  flushList();
  return out;
}

export default function AnnouncementBody({ text }) {
  const blocks = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.replace(/^\n+|\n+$/g, ''))
    .filter((b) => b.trim().length > 0);

  return <div className="announcement-body">{blocks.map((block, i) => parseBlock(block, i))}</div>;
}
