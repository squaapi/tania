import React from 'react';

function cleanResponseText(raw) {
  let s = String(raw || '');
  // Strip any leaked reasoning blocks or outer markdown code fences
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  s = s.replace(/^```(?:markdown|md|json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');
  // Strip raw SQL code blocks if model ever embeds them in prose
  s = s.replace(/```sql[\s\S]*?```/gi, '');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

function renderInline(text, onOpenPiiAudit) {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[A-Z0-9_]{3,24}\])/g;
  const parts = String(text || '').split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="md-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^\[[A-Z0-9_]{3,24}\]$/.test(part)) {
      return (
        <button
          key={idx}
          type="button"
          className="pii-token"
          onClick={onOpenPiiAudit}
          style={{ margin: '0 2px' }}
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export default function MarkdownMessage({ text, onOpenPiiAudit }) {
  const cleaned = cleanResponseText(text);
  if (!cleaned) return null;

  const lines = cleaned.split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())) {
      const headers = parseTableRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
      i += 1;
      continue;
    }

    // Unordered list (-, *, •)
    if (/^(?:[-*•])\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^(?:[-*•])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^(?:[-*•])\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. )
    if (/^\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^(?:[-*•]|\d+[.)])\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim()))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') });
  }

  return (
    <div className="md-body">
      {blocks.map((blk, idx) => {
        if (blk.type === 'heading') {
          return (
            <div key={idx} className={`md-heading md-h${blk.level}`}>
              {renderInline(blk.text, onOpenPiiAudit)}
            </div>
          );
        }
        if (blk.type === 'ul') {
          return (
            <ul key={idx} className="md-list">
              {blk.items.map((it, j) => (
                <li key={j}>{renderInline(it, onOpenPiiAudit)}</li>
              ))}
            </ul>
          );
        }
        if (blk.type === 'ol') {
          return (
            <ol key={idx} className="md-list md-ol">
              {blk.items.map((it, j) => (
                <li key={j}>{renderInline(it, onOpenPiiAudit)}</li>
              ))}
            </ol>
          );
        }
        if (blk.type === 'table') {
          return (
            <div key={idx} className="card" style={{ overflowX: 'auto', margin: '4px 0' }}>
              <table className="swiss-table" style={{ fontSize: '11.5px' }}>
                <thead>
                  <tr>
                    {blk.headers.map((h, hi) => (
                      <th key={hi} style={{ padding: '6px 10px' }}>
                        {renderInline(h, onOpenPiiAudit)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {blk.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) => (
                        <td key={ci} style={{ padding: '6px 10px' }}>
                          {renderInline(cell, onOpenPiiAudit)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="md-p">
            {renderInline(blk.text, onOpenPiiAudit)}
          </p>
        );
      })}
    </div>
  );
}
