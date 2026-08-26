import React, { useEffect, useState } from 'react';
import { 
  db, 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  updateDoc, 
  doc, 
  getDoc,
  increment, 
  setDoc, 
  deleteDoc, 
  auth,
  handleFirestoreError,
  OperationType
} from '../firebase';
import { SavedMeme } from '../types';
import { Heart, MessageCircle, Share2, Repeat, User, Clock, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../utils';

interface SocialFeedProps {
  onRemix: (meme: SavedMeme) => void;
}

export const SocialFeed: React.FC<SocialFeedProps> = ({ onRemix }) => {
  const [memes, setMemes] = useState<SavedMeme[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());

  useEffect(() => {
    const q = query(
      collection(db, 'memes'),
      where('isPublic', '==', true),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const memeData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SavedMeme[];
      // Sort newest first by timestamp or createdAt
      memeData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setMemes(memeData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'memes');
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!auth.currentUser || memes.length === 0) {
      setUserLikes(new Set());
      return;
    }

    const currentUserId = auth.currentUser.uid;
    let isCancelled = false;

    const fetchLikes = async () => {
      const likedIds = new Set<string>();
      await Promise.all(
        memes.map(async (meme) => {
          try {
            const likeDoc = await getDoc(doc(db, `memes/${meme.id}/likes/${currentUserId}`));
            if (likeDoc.exists() && !isCancelled) {
              likedIds.add(meme.id);
            }
          } catch {
            // Ignore permission / network glitches
          }
        })
      );
      if (!isCancelled) {
        setUserLikes(likedIds);
      }
    };

    fetchLikes();

    return () => {
      isCancelled = true;
    };
  }, [memes, auth.currentUser]);

  const handleLike = async (memeId: string) => {
    if (!auth.currentUser) {
      alert("Please sign in to like memes!");
      return;
    }

    const likeRef = doc(db, `memes/${memeId}/likes/${auth.currentUser.uid}`);
    const memeRef = doc(db, 'memes', memeId);

    try {
      if (userLikes.has(memeId)) {
        await deleteDoc(likeRef);
        await updateDoc(memeRef, { likesCount: increment(-1) });
        setUserLikes(prev => {
          const next = new Set(prev);
          next.delete(memeId);
          return next;
        });
      } else {
        await setDoc(likeRef, { timestamp: new Date().toISOString() });
        await updateDoc(memeRef, { likesCount: increment(1) });
        setUserLikes(prev => new Set(prev).add(memeId));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `memes/${memeId}`);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <TrendingUp className="animate-bounce text-black" size={48} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-3 mb-8">
        <TrendingUp size={32} />
        <h2 className="text-3xl font-black uppercase tracking-tighter">Trending Memes</h2>
      </div>

      <AnimatePresence>
        {memes.map((meme, index) => (
          <motion.div
            key={meme.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="bg-white border-4 border-black rounded-2xl overflow-hidden shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
          >
            {/* Author Header */}
            <div className="p-4 border-b-4 border-black flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-100 border-2 border-black overflow-hidden">
                  {meme.authorPhoto ? (
                    <img src={meme.authorPhoto} alt={meme.authorName} referrerPolicy="no-referrer" />
                  ) : (
                    <User className="p-2" />
                  )}
                </div>
                <div>
                  <p className="font-black text-sm uppercase">{meme.authorName || 'Anonymous'}</p>
                  <div className="flex items-center gap-1 text-[10px] text-gray-400 font-bold uppercase">
                    <Clock size={10} />
                    {new Date(meme.timestamp).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <button className="p-2 hover:bg-gray-100 rounded-full border-2 border-transparent hover:border-black transition-all">
                <Share2 size={18} />
              </button>
            </div>

            {/* Meme Content */}
            <div className="relative aspect-square bg-gray-100">
              <img 
                src={meme.dataUrl} 
                alt="Meme" 
                className="w-full h-full object-contain" 
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Actions */}
            <div className="p-4 flex items-center gap-6 border-t-4 border-black">
              <button 
                onClick={() => handleLike(meme.id)}
                className={cn(
                  "flex items-center gap-2 font-black uppercase transition-all",
                  userLikes.has(meme.id) ? "text-red-500 scale-110" : "hover:scale-110"
                )}
              >
                <Heart fill={userLikes.has(meme.id) ? "currentColor" : "none"} size={24} />
                <span>{meme.likesCount || 0}</span>
              </button>
              <button className="flex items-center gap-2 font-black uppercase hover:scale-110 transition-all">
                <MessageCircle size={24} />
                <span>0</span>
              </button>
              <button 
                onClick={() => onRemix(meme)}
                className="flex items-center gap-2 font-black uppercase hover:scale-110 transition-all ml-auto group"
              >
                <Repeat size={24} className="group-hover:rotate-180 transition-transform duration-500" />
                <span>{meme.remixCount || 0}</span>
              </button>
            </div>

            {/* Hashtags */}
            {meme.hashtags && meme.hashtags.length > 0 && (
              <div className="px-4 pb-4 flex flex-wrap gap-2">
                {meme.hashtags.map(tag => (
                  <span key={tag} className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
