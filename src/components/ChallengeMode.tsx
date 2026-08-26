import React, { useEffect, useState } from 'react';
import { 
  db, 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  addDoc,
  auth,
  handleFirestoreError,
  OperationType
} from '../firebase';
import { Challenge, SavedMeme } from '../types';
import { Trophy, Clock, Sparkles, User, Heart, Share2, MessageCircle, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../utils';

interface ChallengeModeProps {
  onParticipate: (challenge: Challenge) => void;
}

export const ChallengeMode: React.FC<ChallengeModeProps> = ({ onParticipate }) => {
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [entries, setEntries] = useState<SavedMeme[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'challenges'),
      where('isActive', '==', true),
      limit(1)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const challenge = {
          id: snapshot.docs[0].id,
          ...snapshot.docs[0].data()
        } as Challenge;
        setActiveChallenge(challenge);
        fetchEntries(challenge.id);
      } else {
        setActiveChallenge(null);
        setLoading(false);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'challenges');
    });

    return () => unsubscribe();
  }, []);

  const handleStartDefaultChallenge = async () => {
    if (!auth.currentUser) {
      alert("Please sign in to start a challenge!");
      return;
    }

    setCreating(true);
    try {
      await addDoc(collection(db, 'challenges'), {
        prompt: "Explain your morning coffee ritual using only 90s meme logic",
        imageUrl: "https://picsum.photos/seed/catyell/800/600",
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        isActive: true
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'challenges');
    } finally {
      setCreating(false);
    }
  };

  const fetchEntries = (challengeId: string) => {
    const q = query(
      collection(db, 'memes'),
      where('challengeId', '==', challengeId),
      where('isPublic', '==', true),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const entryData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SavedMeme[];
      setEntries(entryData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'memes');
    });

    return () => unsubscribe();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Trophy className="animate-bounce text-yellow-400" size={48} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-12 pb-20">
      {/* Active Challenge Hero */}
      {activeChallenge ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-yellow-400 border-4 border-black rounded-3xl p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-4">
            <Trophy size={64} className="text-black/10 -rotate-12" />
          </div>
          
          <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center">
            <div className="w-full md:w-1/3 aspect-square bg-white border-4 border-black rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <img src={activeChallenge.imageUrl} alt="Challenge" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            
            <div className="flex-1 space-y-4 text-center md:text-left">
              <div className="inline-flex items-center gap-2 bg-black text-white px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest">
                <Sparkles size={14} />
                Daily Challenge
              </div>
              <h2 className="text-4xl font-black uppercase leading-none tracking-tighter">
                {activeChallenge.prompt}
              </h2>
              <div className="flex items-center justify-center md:justify-start gap-4 text-sm font-bold uppercase">
                <div className="flex items-center gap-1">
                  <Clock size={16} />
                  Ends in 14h 22m
                </div>
                <div className="flex items-center gap-1">
                  <Trophy size={16} />
                  Top Prize: 500 MemeCoins
                </div>
              </div>
              <button 
                onClick={() => onParticipate(activeChallenge)}
                className="w-full md:w-auto px-8 py-4 bg-black text-white border-4 border-black rounded-xl font-black uppercase tracking-widest hover:bg-gray-800 transition-all shadow-[4px_4px_0px_0px_rgba(255,255,255,0.3)] active:translate-x-[2px] active:translate-y-[2px]"
              >
                Participate Now
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        <div className="bg-gray-100 border-4 border-black border-dashed rounded-3xl p-12 text-center space-y-4">
          <Trophy size={48} className="mx-auto text-gray-400" />
          <div>
            <h2 className="text-2xl font-black uppercase">No Active Challenges</h2>
            <p className="font-bold text-gray-500 mt-1">Start today&apos;s community challenge and unleash the meme creators!</p>
          </div>
          <button
            onClick={handleStartDefaultChallenge}
            disabled={creating}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#00FF00] text-black border-3 border-black rounded-xl font-black uppercase tracking-tight hover:bg-[#00E600] shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-50"
          >
            <Plus size={18} />
            <span>{creating ? "Launching Challenge..." : "Launch Daily Challenge"}</span>
          </button>
        </div>
      )}

      {/* Leaderboard */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-black uppercase tracking-tighter">Leaderboard</h3>
          <div className="text-xs font-bold uppercase text-gray-400 underline cursor-pointer">View All Entries</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {entries.map((entry, index) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white border-4 border-black rounded-2xl overflow-hidden shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] group"
              >
                <div className="relative aspect-square bg-gray-100">
                  <img src={entry.dataUrl} alt="Entry" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  <div className="absolute top-2 left-2 bg-black text-white w-8 h-8 rounded-full flex items-center justify-center font-black border-2 border-white">
                    #{index + 1}
                  </div>
                </div>
                <div className="p-3 flex items-center justify-between border-t-4 border-black">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-gray-100 border border-black overflow-hidden">
                      {entry.authorPhoto ? (
                        <img src={entry.authorPhoto} alt={entry.authorName} referrerPolicy="no-referrer" />
                      ) : (
                        <User className="p-1" />
                      )}
                    </div>
                    <span className="text-[10px] font-black uppercase truncate max-w-[80px]">
                      {entry.authorName || 'Anon'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-[10px] font-black uppercase">
                      <Heart size={12} className="text-red-500" fill="currentColor" />
                      {entry.likesCount || 0}
                    </div>
                    <Share2 size={12} className="cursor-pointer hover:scale-110 transition-transform" />
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
