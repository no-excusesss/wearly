'use client';

import Image from 'next/image';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { genderOptions } from '@/lib/gender';
import type { Gender } from '@/lib/types';

export function GenderPicker({
  value,
  onChange,
  label = 'Gender',
  name = 'gender',
  disabled = false,
}: {
  value: Gender;
  onChange: (gender: Gender) => void;
  label?: string;
  name?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const selected = genderOptions.find((option) => option.id === value)!;
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    menu.current
      ?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
    menu.current?.scrollIntoView({ block: 'nearest' });
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const portrait = (gender: Gender) => (
    <span className="gender-picker-portrait" aria-hidden="true">
      <Image src={`/characters/${gender}/work.png`} alt="" fill sizes="56px" />
    </span>
  );
  return (
    <div
      className="gender-picker"
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        if (
          open &&
          /^[a-z]$/i.test(event.key) &&
          !event.ctrlKey &&
          !event.metaKey
        ) {
          const option = genderOptions.find((entry) =>
            entry.label.toLowerCase().startsWith(event.key.toLowerCase()),
          );
          if (option) {
            event.preventDefault();
            menu.current
              ?.querySelector<HTMLButtonElement>(`[data-gender="${option.id}"]`)
              ?.focus();
          }
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
          return;
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        const buttons = Array.from(
          menu.current?.querySelectorAll<HTMLButtonElement>(
            '[role="option"]',
          ) ?? [],
        );
        const current = buttons.findIndex(
          (button) => button === document.activeElement,
        );
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : (current +
                  (event.key === 'ArrowDown' ? 1 : -1) +
                  buttons.length) %
                buttons.length;
        buttons[next]?.focus();
      }}
    >
      <span className="gender-picker-label" id={`${id}-label`}>
        {label}
      </span>
      <input type="hidden" name={name} value={value} />
      <button
        className="gender-picker-trigger"
        type="button"
        ref={trigger}
        disabled={disabled}
        aria-label={label}
        aria-describedby={`${id}-selected`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        onClick={() => setOpen(!open)}
      >
        {portrait(value)}
        <span className="gender-picker-copy" id={`${id}-selected`}>
          <strong>{selected.label}</strong>
          <span>{selected.copy}</span>
        </span>
        <ChevronDown
          size={21}
          className={open ? 'is-open' : ''}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          className="gender-picker-menu"
          id={`${id}-options`}
          ref={menu}
          role="listbox"
          aria-labelledby={`${id}-label`}
        >
          <p className="gender-picker-menu-heading">Personalise your Wearly</p>
          {genderOptions.map((option) => (
            <button
              type="button"
              key={option.id}
              data-gender={option.id}
              role="option"
              aria-selected={option.id === value}
              tabIndex={option.id === value ? 0 : -1}
              onClick={() => {
                onChange(option.id);
                close();
              }}
            >
              {portrait(option.id)}
              <span className="gender-picker-copy">
                <strong>{option.label}</strong>
                <span>{option.copy}</span>
              </span>
              <span className="gender-picker-check" aria-hidden="true">
                {option.id === value && <Check size={17} strokeWidth={2.5} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
