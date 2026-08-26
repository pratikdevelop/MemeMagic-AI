import React, { useState, useMemo } from 'react';
import { 
  Flame, 
  Sparkles, 
  Dog, 
  Smile, 
  Layers, 
  Search, 
  X, 
  ArrowRight,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MemeTemplate } from '../types';
import { cn } from '../utils';

export const MEME_TEMPLATES: MemeTemplate[] = [
  // Trending Category
  { 
    id: 't1', 
    name: 'Distracted Boyfriend', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/distractedbf/800/600',
    tags: ['jealous', 'choice', 'boyfriend', 'walking']
  },
  { 
    id: 't2', 
    name: 'Two Buttons Dilemma', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/twobuttons/800/600',
    tags: ['choice', 'hard decision', 'sweating', 'button']
  },
  { 
    id: 't3', 
    name: 'Change My Mind', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/changemymind/800/600',
    tags: ['opinion', 'debate', 'table', 'mug']
  },
  { 
    id: 't4', 
    name: 'Expanding Brain', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/expandingbrain/800/600',
    tags: ['galaxy', 'iq', 'evolution', 'intelligence']
  },
  { 
    id: 't5', 
    name: 'Trade Offer', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/tradeoffer/800/600',
    tags: ['deal', 'offer', 'suit', 'tiktok']
  },
  { 
    id: 't6', 
    name: 'This Is Fine', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/thisisfine/800/600',
    tags: ['fire', 'chaos', 'dog', 'calm', 'coffee']
  },
  { 
    id: 't7', 
    name: 'Left Exit 12 Off Ramp', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/highwayexit/800/600',
    tags: ['highway', 'car drift', 'swerve', 'decision']
  },
  { 
    id: 't8', 
    name: 'Panik Kalm Panik', 
    category: 'Trending',
    url: 'https://picsum.photos/seed/panikkalm/800/600',
    tags: ['meme man', 'panic', 'calm', 'relieved']
  },

  // Classic Category
  { 
    id: 'c1', 
    name: 'Drake Hotline Bling', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/drake/800/600',
    tags: ['drake', 'yes', 'no', 'dislike', 'like']
  },
  { 
    id: 'c2', 
    name: 'Success Kid', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/successkid/800/600',
    tags: ['win', 'beach', 'fist', 'baby', 'victory']
  },
  { 
    id: 'c3', 
    name: 'Bad Luck Brian', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/badluckbrian/800/600',
    tags: ['unlucky', 'vest', 'school photo', 'fail']
  },
  { 
    id: 'c4', 
    name: 'Disaster Girl', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/disastergirl/800/600',
    tags: ['fire', 'smile', 'smug', 'burning house']
  },
  { 
    id: 'c5', 
    name: 'One Does Not Simply', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/mordor/800/600',
    tags: ['boromir', 'lotr', 'mordor', 'hard']
  },
  { 
    id: 'c6', 
    name: 'Roll Safe (Think About It)', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/rollsafe/800/600',
    tags: ['smart', 'brain', 'logic', 'head tap']
  },
  { 
    id: 'c7', 
    name: 'Hide the Pain Harold', 
    category: 'Classic',
    url: 'https://picsum.photos/seed/haroldpain/800/600',
    tags: ['harold', 'awkward smile', 'pain', 'coffee']
  },

  // Animals Category
  { 
    id: 'a1', 
    name: 'Woman Yelling at Cat', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/catyell/800/600',
    tags: ['smudge', 'salad', 'argument', 'yelling', 'table']
  },
  { 
    id: 'a2', 
    name: 'Doge (Much Wow)', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/doge/800/600',
    tags: ['shiba inu', 'wow', 'doge', 'crypto']
  },
  { 
    id: 'a3', 
    name: 'Swole Doge vs Cheems', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/swoledoge/800/600',
    tags: ['buff', 'weak', 'past vs present', 'dog']
  },
  { 
    id: 'a4', 
    name: 'Grumpy Cat', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/grumpycat/800/600',
    tags: ['tardar sauce', 'no', 'frown', 'grumpy']
  },
  { 
    id: 'a5', 
    name: 'Pop Cat', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/popcat/800/600',
    tags: ['pop', 'open mouth', 'cat', 'click']
  },
  { 
    id: 'a6', 
    name: 'Confused Husky', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/confuseddog/800/600',
    tags: ['dog', 'head tilt', 'question', 'husky']
  },
  { 
    id: 'a7', 
    name: 'Chill Capybara', 
    category: 'Animals',
    url: 'https://picsum.photos/seed/capybara/800/600',
    tags: ['capybara', 'zen', 'chill', 'bath', 'yuzu']
  },

  // Reactions Category
  { 
    id: 'r1', 
    name: 'Leonardo DiCaprio Laughing', 
    category: 'Reactions',
    url: 'https://picsum.photos/seed/leolaugh/800/600',
    tags: ['django', 'drink', 'laughing', 'smug']
  },
  { 
    id: 'r2', 
    name: 'Surprised Pikachu', 
    category: 'Reactions',
    url: 'https://picsum.photos/seed/pikachu/800/600',
    tags: ['shocked', 'open mouth', 'pokemon', 'consequence']
  },
  { 
    id: 'r3', 
    name: 'Spider-Man Pointing', 
    category: 'Reactions',
    url: 'https://picsum.photos/seed/spiderman/800/600',
    tags: ['same', 'pointing', 'identical', 'clone']
  },
  { 
    id: 'r4', 
    name: 'Disappointed Fan', 
    category: 'Reactions',
    url: 'https://picsum.photos/seed/disappointed/800/600',
    tags: ['hands on hips', 'stadium', 'cricket', 'disbelief']
  },
  { 
    id: 'r5', 
    name: 'Buff Guy Helping at PC', 
    category: 'Reactions',
    url: 'https://picsum.photos/seed/buffguy/800/600',
    tags: ['wholesome', 'gaming', 'gym bro', 'advice']
  }
];

const CATEGORIES = [
  { id: 'All', label: 'All Templates', icon: Layers },
  { id: 'Trending', label: 'Trending', icon: Flame },
  { id: 'Classic', label: 'Classic', icon: Sparkles },
  { id: 'Animals', label: 'Animals', icon: Dog },
  { id: 'Reactions', label: 'Reactions', icon: Smile },
] as const;

type CategoryType = typeof CATEGORIES[number]['id'];

interface TemplateGalleryProps {
  onSelect: (url: string) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({ onSelect }) => {
  const [activeCategory, setActiveCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Calculate counts per category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: MEME_TEMPLATES.length,
      Trending: 0,
      Classic: 0,
      Animals: 0,
      Reactions: 0
    };
    MEME_TEMPLATES.forEach(t => {
      if (counts[t.category] !== undefined) {
        counts[t.category]++;
      }
    });
    return counts;
  }, []);

  // Filter templates based on active category and search query
  const filteredTemplates = useMemo(() => {
    return MEME_TEMPLATES.filter(template => {
      const matchesCategory = activeCategory === 'All' || template.category === activeCategory;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchesCategory;

      const matchesSearch = 
        template.name.toLowerCase().includes(q) ||
        template.category.toLowerCase().includes(q) ||
        (template.tags && template.tags.some(tag => tag.toLowerCase().includes(q)));

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  return (
    <div className="space-y-6" id="template-gallery-container">
      {/* Filter and Search Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Category Filter Pills */}
        <div 
          id="template-category-pills"
          className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none"
        >
          {CATEGORIES.map(category => {
            const Icon = category.icon;
            const isActive = activeCategory === category.id;
            const count = categoryCounts[category.id] || 0;

            return (
              <button
                key={category.id}
                id={`category-btn-${category.id.toLowerCase()}`}
                onClick={() => setActiveCategory(category.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight whitespace-nowrap transition-all border-2 border-black",
                  isActive
                    ? "bg-black text-white shadow-[4px_4px_0px_0px_rgba(0,255,0,1)] -translate-y-0.5"
                    : "bg-white text-black hover:bg-gray-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                )}
              >
                <Icon 
                  size={15} 
                  className={cn(
                    isActive ? "text-[#00FF00]" : "text-black"
                  )} 
                />
                <span>{category.label}</span>
                <span 
                  className={cn(
                    "ml-0.5 px-1.5 py-0.2 text-[10px] font-bold rounded-full",
                    isActive 
                      ? "bg-[#00FF00] text-black" 
                      : "bg-gray-200 text-gray-700"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Search Field */}
        <div className="relative min-w-[240px] max-w-sm" id="template-search-wrapper">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <Search size={16} />
          </div>
          <input
            id="template-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates & tags..."
            className="w-full pl-9 pr-8 py-2 bg-white border-2 border-black rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#00FF00] shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          />
          {searchQuery && (
            <button
              id="clear-search-btn"
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-black"
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Filter Status Subheader */}
      <div className="flex items-center justify-between text-xs font-bold text-gray-500 px-1">
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-black" />
          <span>
            Showing <strong className="text-black">{filteredTemplates.length}</strong> {activeCategory === 'All' ? 'total' : activeCategory.toLowerCase()} template{filteredTemplates.length === 1 ? '' : 's'}
            {searchQuery && <span> matching &ldquo;{searchQuery}&rdquo;</span>}
          </span>
        </div>
        {(activeCategory !== 'All' || searchQuery) && (
          <button
            id="reset-filter-btn"
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
            }}
            className="text-black hover:text-[#00CC00] underline uppercase text-[11px] font-black tracking-tight"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length > 0 ? (
        <motion.div 
          layout
          id="template-grid"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"
        >
          <AnimatePresence>
            {filteredTemplates.map((template) => (
              <motion.button
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                key={template.id}
                id={`template-card-${template.id}`}
                onClick={() => onSelect(template.url)}
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-xl border-3 border-black bg-white text-left transition-all",
                  "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,255,0,1)] hover:-translate-y-1",
                  "focus:outline-none focus:ring-4 focus:ring-[#00FF00]"
                )}
              >
                {/* Template Image */}
                <img
                  src={template.url}
                  alt={template.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                />

                {/* Category Badge */}
                <div className="absolute top-2 left-2 z-10">
                  <span className="px-2 py-0.5 bg-black/80 backdrop-blur-xs text-[#00FF00] border border-white/20 rounded-md text-[10px] font-black uppercase tracking-wider">
                    {template.category}
                  </span>
                </div>

                {/* Hover Details Overlay */}
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <span className="text-xs font-black text-white uppercase tracking-tight leading-tight line-clamp-1">
                    {template.name}
                  </span>
                  
                  {template.tags && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {template.tags.slice(0, 2).map((tag, idx) => (
                        <span key={idx} className="text-[9px] text-gray-300 bg-white/20 px-1.5 py-0.2 rounded font-medium">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-black text-[#00FF00] uppercase tracking-wider">
                    <span>Use Template</span>
                    <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        /* Empty State */
        <div 
          id="template-empty-state"
          className="bg-white border-3 border-black rounded-2xl p-10 text-center space-y-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]"
        >
          <div className="w-12 h-12 rounded-full bg-gray-100 border-2 border-black flex items-center justify-center mx-auto">
            <Search size={22} className="text-gray-500" />
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-xl uppercase tracking-tight">No Templates Found</h4>
            <p className="text-sm text-gray-500 max-w-sm mx-auto font-medium">
              No meme templates matched your current filter &ldquo;{searchQuery || activeCategory}&rdquo;.
            </p>
          </div>
          <button
            id="clear-filter-empty-btn"
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
            }}
            className="px-5 py-2.5 bg-[#00FF00] border-2 border-black rounded-xl font-black text-xs uppercase tracking-tight shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-[#00E600] active:translate-x-0.5 active:translate-y-0.5"
          >
            Show All Templates
          </button>
        </div>
      )}
    </div>
  );
};

