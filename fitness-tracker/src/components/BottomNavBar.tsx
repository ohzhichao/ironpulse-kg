import { BookOpen, Dumbbell, History, Utensils } from 'lucide-react'
import type { AppTab } from '../core/types'

interface BottomNavBarProps {
  activeTab: AppTab
  onTrainClick: () => void
  onSelectTab: (tab: AppTab) => void
}

export function BottomNavBar({ activeTab, onTrainClick, onSelectTab }: BottomNavBarProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <div className="bottom-nav-inner">
        <button
          type="button"
          id="nav-tab-train"
          className={`nav-tab-btn ${activeTab === 'train' ? 'is-active' : ''}`}
          onClick={onTrainClick}
        >
          <Dumbbell size={20} />
          <span>Train</span>
        </button>

        <button
          type="button"
          id="nav-tab-exercises"
          className={`nav-tab-btn ${activeTab === 'exercises' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('exercises')}
        >
          <BookOpen size={20} />
          <span>Exercises</span>
        </button>

        <button
          type="button"
          id="nav-tab-history"
          className={`nav-tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('history')}
        >
          <History size={20} />
          <span>History</span>
        </button>

        <button
          type="button"
          id="nav-tab-food"
          className={`nav-tab-btn ${activeTab === 'food' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('food')}
        >
          <Utensils size={20} />
          <span>Food</span>
        </button>
      </div>
    </nav>
  )
}
