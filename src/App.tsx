/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ImageIcon, Sparkles, Wand2, TrendingUp, Trophy, User, LogOut, Home } from 'lucide-react';
import { MemeEditor } from './components/MemeEditor';
import { TemplateGallery } from './components/TemplateGallery';
import { SocialFeed } from './components/SocialFeed';
import { ChallengeMode } from './components/ChallengeMode';
import { motion, AnimatePresence } from 'motion/react';
import { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, FirebaseUser, db, doc, setDoc, getDoc } from './firebase';
import { UserProfile, Challenge, SavedMeme } from './types';

type View = 'home' | 'editor' | 'feed' | 'challenges' | 'profile';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [initialText, setInitialText] = useState<{ top: string; bottom: string } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Fetch or create profile
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'Meme Lord',
            photoURL: firebaseUser.photoURL || '',
            humorStyle: 'Sarcastic',
            stats: { memesCreated: 0, totalLikes: 0, challengeWins: 0 }
          };
          await setDoc(doc(db, 'users', firebaseUser.uid), newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setView('home');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleSelectImage = (img: string) => {
    setSelectedImage(img);
    setInitialText(null);
    setView('editor');
  };

  const handleRemix = (meme: SavedMeme) => {
    setSelectedImage(meme.dataUrl);
    setInitialText({ top: meme.topText || '', bottom: meme.bottomText || '' });
    setView('editor');
  };

  const handleReset = () => {
    setSelectedImage(null);
    setInitialText(null);
    setView('home');
    setActiveChallenge(null);
  };

  const handleParticipate = (challenge: Challenge) => {
    setSelectedImage(challenge.imageUrl);
    setActiveChallenge(challenge);
    setView('editor');
  };

  return (
    <div className="min-h-screen bg-[#fafafa] selection:bg-[#00FF00] selection:text-black">
      {/* Header */}
      <header className="border-b-4 border-black bg-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-black p-2 rounded-lg rotate-[-3deg]">
              <Wand2 className="text-[#00FF00]" size={28} />
            </div>
            <h1 className="text-3xl font-display uppercase tracking-tighter">
              Meme<span className="text-[#00FF00]">Magic</span> AI
            </h1>
          </div>
          
          <div className="hidden sm:flex items-center gap-8">
            <button 
              onClick={() => setView('home')} 
              className={`flex items-center gap-2 text-sm font-black uppercase tracking-tighter transition-all ${view === 'home' ? 'text-[#00FF00]' : 'hover:text-[#00FF00]'}`}
            >
              <Home size={18} />
              Home
            </button>
            <button 
              onClick={() => setView('feed')} 
              className={`flex items-center gap-2 text-sm font-black uppercase tracking-tighter transition-all ${view === 'feed' ? 'text-[#00FF00]' : 'hover:text-[#00FF00]'}`}
            >
              <TrendingUp size={18} />
              Feed
            </button>
            <button 
              onClick={() => setView('challenges')} 
              className={`flex items-center gap-2 text-sm font-black uppercase tracking-tighter transition-all ${view === 'challenges' ? 'text-[#00FF00]' : 'hover:text-[#00FF00]'}`}
            >
              <Trophy size={18} />
              Challenges
            </button>
            
            {user ? (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 bg-black text-white px-3 py-1.5 rounded-full border-2 border-[#00FF00]">
                  <div className="w-6 h-6 rounded-full overflow-hidden border border-white">
                    <img src={user.photoURL || ''} alt="Profile" referrerPolicy="no-referrer" />
                  </div>
                  <span className="text-xs font-black uppercase tracking-tighter">{profile?.stats.totalLikes || 0} 🔥</span>
                </div>
                <button onClick={handleLogout} className="text-gray-400 hover:text-red-500 transition-colors">
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <button 
                onClick={handleLogin}
                className="bg-black text-white px-6 py-2 rounded-full font-black text-sm uppercase hover:scale-105 transition-transform border-2 border-transparent hover:border-[#00FF00]"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-12">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-16"
            >
              {/* Hero Section */}
              <section className="text-center space-y-6 max-w-3xl mx-auto">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black text-white text-xs font-bold uppercase tracking-widest">
                  <Sparkles size={14} className="text-[#00FF00]" />
                  Powered by Gemini 3.1 Pro
                </div>
                <h2 className="text-6xl sm:text-8xl font-display uppercase leading-[0.85] tracking-tighter">
                  Stop guessing.<br />
                  Start <span className="text-[#00FF00] italic">Meming.</span>
                </h2>
                <p className="text-xl text-gray-500 font-medium max-w-xl mx-auto">
                  Upload any image and let our AI analyze the context to suggest the perfect punchline.
                </p>
                
                <div className="pt-8">
                  <button 
                    onClick={() => document.getElementById('file-upload')?.click()}
                    className="group relative inline-flex items-center gap-3 px-10 py-5 bg-[#00FF00] border-4 border-black rounded-2xl font-display text-3xl uppercase tracking-tight shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[-4px] hover:translate-y-[-4px] hover:shadow-[16px_16px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-x-[4px] active:translate-y-[4px] active:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                  >
                    <ImageIcon size={32} />
                    Upload Image
                    <input 
                      id="file-upload"
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => handleSelectImage(ev.target?.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </button>
                </div>
              </section>

              {/* Templates Section */}
              <section className="space-y-8" id="templates-section">
                <div className="flex items-end justify-between border-b-4 border-black pb-4">
                  <div>
                    <h3 className="text-4xl font-display uppercase tracking-tight">Template Gallery</h3>
                    <p className="text-sm font-bold text-gray-500 mt-1">Browse and filter curated meme templates across trending, classic, and animal categories</p>
                  </div>
                  <div className="hidden sm:block">
                    <span className="px-3 py-1 bg-black text-[#00FF00] font-black text-xs uppercase tracking-widest rounded-lg border-2 border-black">
                      Pick &amp; Meme
                    </span>
                  </div>
                </div>
                <TemplateGallery onSelect={handleSelectImage} />
              </section>
            </motion.div>
          )}

          {view === 'editor' && selectedImage && (
            <motion.div
              key="editor"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <MemeEditor 
                initialImageUrl={selectedImage} 
                initialTopText={initialText?.top}
                initialBottomText={initialText?.bottom}
                onReset={handleReset} 
                challengeId={activeChallenge?.id}
              />
            </motion.div>
          )}

          {view === 'feed' && (
            <motion.div
              key="feed"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <SocialFeed onRemix={handleRemix} />
            </motion.div>
          )}

          {view === 'challenges' && (
            <motion.div
              key="challenges"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <ChallengeMode onParticipate={handleParticipate} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-black bg-white py-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-3">
            <Wand2 size={24} />
            <span className="font-display text-xl uppercase tracking-tight">MemeMagic AI</span>
          </div>
          <div className="flex gap-8 text-xs font-bold uppercase tracking-widest text-gray-400">
            <a href="#" className="hover:text-black">Privacy</a>
            <a href="#" className="hover:text-black">Terms</a>
            <a href="#" className="hover:text-black">API</a>
            <a href="#" className="hover:text-black">Twitter</a>
          </div>
          <p className="text-xs font-mono text-gray-400">© 2026 MEMEMAGIC_LABS</p>
        </div>
      </footer>
    </div>
  );
}
