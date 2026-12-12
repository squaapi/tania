import React from 'react';

export function TaniaLogoMark({ size = 28, className = '' }) {
  return (
    <span
      className={`tania-logo-badge ${className}`.trim()}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.26)}px`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Main T crossbar + left stem in deep obsidian-plum (switches cleanly on dark surfaces via CSS var) */}
        <path
          d="M17 11H55V26H39V54H25V26H9V19L17 11Z"
          fill="var(--logo-ink)"
        />
        {/* Folded top-left document corner in Tania magenta */}
        <path d="M9 19H17V11L9 19Z" fill="#EC007E" />
        {/* Subtle fold shadow */}
        <path d="M17 19H9L17 21.5V19Z" fill="rgba(0,0,0,0.22)" />
        {/* Rising upward magenta arrow through the right half of the T stem */}
        <path
          d="M32 16.5L43.5 27.5H39V54H32V16.5Z"
          fill="#EC007E"
        />
        <path
          d="M32 16.5L22.5 26H32V16.5Z"
          fill="#EC007E"
        />
      </svg>
    </span>
  );
}

export default TaniaLogoMark;
