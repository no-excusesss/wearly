'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

export type OccasionOption = {
  value: string;
  label: string;
  tone: string;
  number?: string;
};

export function OccasionPicker({
  value,
  options,
  onChange,
  inline = false,
}: {
  value: string;
  options: OccasionOption[];
  onChange: (value: string) => void;
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const selected =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    setOpen(false);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ??
        [],
    );
    const current = buttons.findIndex(
      (button) => button === document.activeElement,
    );
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) %
            buttons.length;
    buttons[next]?.focus();
  };

  return (
    <div
      className={`occasion-picker${inline ? ' occasion-picker-inline' : ''}`}
      ref={rootRef}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? menuId : undefined}
        aria-label="Occasion"
        className="occasion-picker-trigger"
        ref={triggerRef}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="occasion-picker-number">
          {selected.number ??
            String(options.indexOf(selected) + 1).padStart(2, '0')}
        </span>
        <span className="occasion-picker-copy">
          <strong>{selected.label}</strong>
          <small>{selected.tone}</small>
        </span>
        <ChevronDown className={open ? 'open' : ''} size={21} />
      </button>
      {open && (
        <div
          className="occasion-picker-menu"
          id={menuId}
          ref={menuRef}
          role="listbox"
          aria-label="Choose occasion"
        >
          {options.map((option) => (
            <button
              aria-selected={option.value === value}
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
                triggerRef.current?.focus({ preventScroll: true });
              }}
              role="option"
              type="button"
            >
              <span>
                {option.number ??
                  String(options.indexOf(option) + 1).padStart(2, '0')}
              </span>
              <span>
                <strong>{option.label}</strong>
                <small>{option.tone}</small>
              </span>
              {option.value === value && <Check size={17} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
