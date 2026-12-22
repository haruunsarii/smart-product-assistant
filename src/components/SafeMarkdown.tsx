'use client';

import { memo, type AnchorHTMLAttributes } from 'react';
import ReactMarkdown from 'react-markdown';

interface SafeMarkdownProps {
  content: string;
  isStreaming: boolean;
}

export function sanitizeSafeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

function stabilizePartialMarkdown(content: string, isStreaming: boolean): string {
  if (!isStreaming) return content;

  const fenceMatches = content.match(/```/g);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    return `${content}\n\`\`\``;
  }
  return content;
}

function SafeLink({
  href,
  children,
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  if (!href || href.trim() === '') {
    return (
      <span
        className="blocked-link"
        title="Güvenli olmayan URL protokolü engellendi"
      >
        [Engellenen bağlantı] {children}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="md-link"
    >
      {children}
    </a>
  );
}

export const SafeMarkdown = memo(function SafeMarkdown({
  content,
  isStreaming,
}: SafeMarkdownProps) {
  const safeContent = stabilizePartialMarkdown(content, isStreaming);

  return (
    <div className="md-content">
      <ReactMarkdown
        urlTransform={sanitizeSafeUrl}
        components={{ a: SafeLink }}
      >
        {safeContent}
      </ReactMarkdown>
    </div>
  );
});
