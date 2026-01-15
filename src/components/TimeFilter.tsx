'use client';

type FilterOption = 'all' | 'today' | 'tomorrow' | 'weekend';

interface TimeFilterProps {
  selected: FilterOption;
  onSelect: (option: FilterOption) => void;
  eventCounts: Record<FilterOption, number>;
}

export default function TimeFilter({ selected, onSelect, eventCounts }: TimeFilterProps) {
  const options: { value: FilterOption; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'today', label: 'Today' },
    { value: 'tomorrow', label: 'Tomorrow' },
    { value: 'weekend', label: 'Weekend' },
  ];

  return (
    <div className="flex gap-2 flex-wrap">
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onSelect(option.value)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
            selected === option.value
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          {option.label}
          <span className="ml-1 text-xs opacity-75">
            ({eventCounts[option.value]})
          </span>
        </button>
      ))}
    </div>
  );
}
