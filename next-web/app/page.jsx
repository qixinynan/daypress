import IslandDaily from './island-daily';
import edition from '../lib/edition.generated.cjs';

export default function HomePage() {
  // Use a deterministic issue on the exported HTML; personalize the date after mounting.
  const today = edition.localDate();
  return <IslandDaily initialDate={today} initialDemo={{ ...edition.makeEdition(edition.SAMPLE, { date: today }), name: '我的生活日报' }} />;
}
