import { ChevronRightIcon } from './Icons';

export default function CategoryCard({ title, icon, onClick }) {
  return (
    <button type="button" className="med-cat-card" onClick={onClick}>
      <span className="med-cat-icon-circle" aria-hidden="true">
        {icon}
      </span>
      <span className="med-cat-footer">
        <span className="med-cat-title">{title}</span>
        <ChevronRightIcon size={16} />
      </span>
    </button>
  );
}
