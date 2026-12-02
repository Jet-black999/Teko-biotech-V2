import { Activity, CloudRain, Droplets, Sprout, Thermometer, type LucideIcon } from 'lucide-react';

const icons: Partial<Record<string, LucideIcon>> = {
  'soil-moisture': Sprout,
  'soil-moisture-digital': Sprout,
  'air-temperature': Thermometer,
  'air-humidity': Droplets,
  'rain-detected': CloudRain
};

type SensorCard = {
  id: string;
  profileId: string;
  label: string;
  result: string;
  detail?: string;
};

export function SensorCards({ items, selected, onSelect }: {
  items: SensorCard[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return <section className="sensor-cards" aria-label="Últimas leituras">
    {items.map(item => {
      const Icon = icons[item.profileId] ?? Activity;
      return <button key={item.id} className="sensor-card" aria-pressed={item.id === selected} onClick={() => onSelect(item.id)}>
        <span className="sensor-label"><Icon size={18} aria-hidden="true" />{item.label}</span>
        <strong>{item.result}</strong>
        {item.detail && <small>{item.detail}</small>}
      </button>;
    })}
  </section>;
}
