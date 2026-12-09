import CategoryCard from './CategoryCard';
import {
  AppleIcon,
  BookIcon,
  PillIcon,
  WellnessHeartIcon,
} from './Icons';

export default function WelcomeScreen({ copy, onSelectCategory }) {
  const categories = [
    {
      id: 'health_basics',
      title: copy.catHealthBasics,
      icon: <BookIcon size={24} />,
    },
    {
      id: 'medicine_info',
      title: copy.catMedicineInfo,
      icon: <PillIcon size={24} />,
    },
    {
      id: 'nutrition',
      title: copy.catNutrition,
      icon: <AppleIcon size={24} />,
    },
    {
      id: 'wellness',
      title: copy.catWellness,
      icon: <WellnessHeartIcon size={24} />,
    },
  ];

  return (
    <section className="med-welcome" aria-label="Welcome to Med">
      <div className="med-welcome-logo-wrap">
        <img
          src="/logo.png"
          alt="Synergy Cloud AI Solutions"
          className="med-welcome-logo"
        />
      </div>

      <h2 className="med-welcome-heading">
        {copy.welcomeTitlePrefix}
        <span className="is-blue">{copy.welcomeTitleHighlight}</span>
        {copy.welcomeTitleSuffix}
      </h2>

      <p className="med-welcome-subtitle">{copy.welcomeSubtitle}</p>

      <div className="med-categories-grid">
        {categories.map((cat) => (
          <CategoryCard
            key={cat.id}
            title={cat.title}
            icon={cat.icon}
            onClick={() => onSelectCategory(cat.id)}
          />
        ))}
      </div>
    </section>
  );
}
