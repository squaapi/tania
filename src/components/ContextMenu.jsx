import React, { useEffect, useRef } from 'react';

export default function ContextMenu({ menu, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!menu) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const handleScroll = () => onClose();
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [menu, onClose]);

  if (!menu || !menu.items || menu.items.length === 0) return null;

  const estWidth = 228;
  const estHeight = menu.items.length * 36 + (menu.title ? 30 : 12);
  const left = Math.max(8, Math.min(menu.x, window.innerWidth - estWidth - 8));
  const top = Math.max(8, Math.min(menu.y, window.innerHeight - estHeight - 8));

  return (
    <div
      ref={ref}
      className="context-menu"
      style={{ left: `${left}px`, top: `${top}px`, minWidth: `${estWidth}px` }}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      {menu.title && <div className="context-menu-title">{menu.title}</div>}
      {menu.items.map((item, idx) => {
        if (item.divider) {
          return <div key={`div-${idx}`} className="context-menu-divider" />;
        }
        const Icon = item.icon;
        return (
          <button
            key={item.label || idx}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={`context-menu-item ${item.danger ? 'danger' : ''}`}
            onClick={() => {
              if (item.disabled) return;
              onClose();
              item.onClick?.();
            }}
          >
            {Icon && <Icon size={13} style={{ flexShrink: 0 }} />}
            <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
