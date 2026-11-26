export function Chip({ selected, children, onClick }: { selected?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button className={`chip ${selected ? 'selected' : ''}`} onClick={onClick} type="button">
      {children}
    </button>
  );
}
