import type { Tab } from '../lib/types';
import { IconCatchUp, IconCode, IconPlan, IconStats, IconToday, IconWeeks } from './Icons';

const TABS: { id: Tab; label: string; Icon: (p: { className?: string }) => React.JSX.Element }[] = [
  { id: 'today', label: 'Today', Icon: IconToday },
  { id: 'catchup', label: 'Catch-up', Icon: IconCatchUp },
  { id: 'plan', label: 'Plan', Icon: IconPlan },
  { id: 'leetcode', label: 'LeetCode', Icon: IconCode },
  { id: 'weeks', label: 'Weeks', Icon: IconWeeks },
  { id: 'stats', label: 'Stats', Icon: IconStats },
];

export function TabBar({ tab, onChange, badge }: { tab: Tab; onChange: (t: Tab) => void; badge: number }) {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-6">
        {TABS.map(({ id, label, Icon }) => {
          const active = id === tab;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition ${
                active ? 'text-accent' : 'text-mute'
              }`}
            >
              <Icon className="h-6 w-6" />
              {label}
              {id === 'catchup' && badge > 0 && (
                <span className="absolute right-[12%] top-2min-w-5 rounded-full bg-bad px-1.5 text-[10px] font-bold leading-5 text-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
