import type { Category } from '../core/constants';
import {
  Baby, Briefcase, Brush, Car, ChefHat, Clapperboard, Coffee, Dumbbell, Gamepad2, Globe, GraduationCap,
  HeartHandshake, Landmark, MicVocal, Mountain, Newspaper, PawPrint, Plane, Rocket, Shirt, Smartphone, Sparkles, Store, Target,
} from 'lucide-react';

const ICONS: Record<Category, typeof HeartHandshake> = {
  comedy: Gamepad2,
  marketing: Store,
  educational: GraduationCap,
  news: Newspaper,
  lifestyle: Coffee,
  tech: Smartphone,
  food: ChefHat,
  travel: Plane,
  motivational: Rocket,
  music: MicVocal,
  sports: Target,
  gaming: Gamepad2,
  fashion: Shirt,
  beauty: Sparkles,
  finance: Briefcase,
  parenting: Baby,
  art: Brush,
  religion: Landmark,
  cars: Car,
  pets: PawPrint,
  storytelling: Clapperboard,
  challenge: Target,
  fitness: Dumbbell,
  science: Globe,
};

export function CategoryIcon({ category, size = 16 }: { category: Category; size?: number }) {
  const Icon = ICONS[category] ?? HeartHandshake;
  void Mountain;
  return <Icon size={size} aria-hidden="true" />;
}
