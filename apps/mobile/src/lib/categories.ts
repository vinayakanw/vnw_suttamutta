import type { CategoryId, Lang } from '../types';
import type { IconName } from '../components/ui';

export const CATEGORY_LIST: { id: CategoryId; en: string; kn: string; icon: IconName }[] = [
  { id: 'civic', en: 'Civic', kn: 'ನಗರ/ಪಟ್ಟಣ', icon: 'business' },
  { id: 'weather', en: 'Weather', kn: 'ಹವಾಮಾನ', icon: 'rainy' },
  { id: 'politics', en: 'Politics', kn: 'ರಾಜಕೀಯ', icon: 'megaphone' },
  { id: 'crime', en: 'Crime & Safety', kn: 'ಅಪರಾಧ', icon: 'shield-checkmark' },
  { id: 'agri', en: 'Agriculture', kn: 'ಕೃಷಿ', icon: 'leaf' },
  { id: 'education', en: 'Education', kn: 'ಶಿಕ್ಷಣ', icon: 'school' },
  { id: 'business', en: 'Business', kn: 'ವಾಣಿಜ್ಯ', icon: 'trending-up' },
  { id: 'sports', en: 'Sports', kn: 'ಕ್ರೀಡೆ', icon: 'trophy' },
  { id: 'cinema', en: 'Cinema', kn: 'ಸಿನೆಮಾ', icon: 'film' },
  { id: 'tech', en: 'Tech', kn: 'ತಂತ್ರಜ್ಞಾನ', icon: 'hardware-chip' },
  { id: 'health', en: 'Health', kn: 'ಆರೋಗ್ಯ', icon: 'medkit' },
];

export function categoryLabel(id: CategoryId | 'general', lang: Lang): string {
  if (id === 'general') return lang === 'kn' ? 'ಸುದ್ದಿ' : 'News';
  const c = CATEGORY_LIST.find((x) => x.id === id);
  return c ? c[lang] : id;
}
