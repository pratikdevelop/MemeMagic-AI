import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, Download, Upload, Trash2, Type as TypeIcon, 
  Move, Palette, AlignLeft, AlignCenter, AlignRight, 
  RotateCcw, History, Layout, X, Loader2, Tag, Mic, MicOff,
  Smile, Ghost, Zap, HelpCircle, MessageSquare, Wand2,
  Wind, Play, Pause, Scissors, Share2, Globe, Info, Target,
  Volume2, Radio
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateMagicCaptions, generateVoiceMeme, rewriteCaption, editMemeImage, makeItViral } from '../services/gemini';
import { cn } from '../utils';
import { MemeStyle, TextElement, SavedMeme, MemeIdea, HumorStyle } from '../types';
import { db, auth, collection, addDoc, serverTimestamp, handleFirestoreError, OperationType } from '../firebase';
import { VoiceCaptionModal } from './VoiceCaptionModal';

interface MemeEditorProps {
  initialImageUrl?: string;
  initialTopText?: string;
  initialBottomText?: string;
  onReset: () => void;
  challengeId?: string;
}

const HUMOR_STYLES: { id: HumorStyle; label: string; icon: any }[] = [
  { id: 'Sarcastic', label: 'Sarcastic', icon: Zap },
  { id: 'Wholesome', label: 'Wholesome', icon: Smile },
  { id: 'Dark', label: 'Dark', icon: Ghost },
  { id: 'Absurdist', label: 'Absurdist', icon: HelpCircle },
  { id: 'Literal', label: 'Literal', icon: MessageSquare },
];

const REWRITE_STYLES = [
  { id: 'Gen Z slang', label: 'Gen Z 🧢' },
  { id: 'Corporate', label: 'Corporate 💼' },
  { id: 'Shakespearean', label: 'Shakespeare 🎭' },
  { id: 'Savage mode', label: 'Savage 😈' },
];

export const MemeEditor: React.FC<MemeEditorProps> = ({ 
  initialImageUrl, 
  initialTopText, 
  initialBottomText, 
  onReset, 
  challengeId 
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);
  const [style, setStyle] = useState<MemeStyle>('classic');
  const [humorStyle, setHumorStyle] = useState<HumorStyle>('Sarcastic');
  const [topText, setTopText] = useState<TextElement>({
    text: initialTopText || '', x: 50, y: 10, fontSize: 40, color: '#ffffff', outlineColor: '#000000'
  });
  const [bottomText, setBottomText] = useState<TextElement>({
    text: initialBottomText || '', x: 50, y: 90, fontSize: 40, color: '#ffffff', outlineColor: '#000000'
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [isRewriting, setIsRewriting] = useState<'top' | 'bottom' | null>(null);
  const [isAnimated, setIsAnimated] = useState(false);
  const [suggestions, setSuggestions] = useState<MemeIdea[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [history, setHistory] = useState<SavedMeme[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [magicPrompt, setMagicPrompt] = useState('');
  const [showMagicEdit, setShowMagicEdit] = useState(false);
  const [isViralizing, setIsViralizing] = useState(false);
  const [viralResult, setViralResult] = useState<{ hashtags: string[]; explanation: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showVoiceStudio, setShowVoiceStudio] = useState(false);
  const [dictatingField, setDictatingField] = useState<'top' | 'bottom' | null>(null);
  
  const [dragging, setDragging] = useState<'top' | 'bottom' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inlineRecognitionRef = useRef<any>(null);

  const startInlineDictation = (field: 'top' | 'bottom') => {
    if (dictatingField === field) {
      if (inlineRecognitionRef.current) {
        inlineRecognitionRef.current.stop();
      }
      setDictatingField(null);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setShowVoiceStudio(true);
      return;
    }

    try {
      if (inlineRecognitionRef.current) {
        inlineRecognitionRef.current.stop();
      }

      const recognition = new SpeechRecognition();
      inlineRecognitionRef.current = recognition;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      setDictatingField(field);

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (field === 'top') {
          setTopText(prev => ({ ...prev, text: transcript.toUpperCase() }));
        } else {
          setBottomText(prev => ({ ...prev, text: transcript.toUpperCase() }));
        }
      };

      recognition.onerror = (e: any) => {
        console.warn('Inline speech error:', e.error);
        setDictatingField(null);
      };

      recognition.onend = () => {
        setDictatingField(null);
      };

      recognition.start();
    } catch (err) {
      console.warn('Speech recognition failed to start:', err);
      setDictatingField(null);
      setShowVoiceStudio(true);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('meme_history');
    if (saved) setHistory(JSON.parse(saved));
  }, []);

  const getHistoryContext = () => {
    return history
      .filter(m => m.topText || m.bottomText)
      .slice(0, 5)
      .map(m => `"${m.topText || ""} ${m.bottomText || ""}"`)
      .join(", ");
  };

  const saveToHistory = (dataUrl: string) => {
    const newMeme: SavedMeme = {
      id: Date.now().toString(),
      dataUrl,
      timestamp: Date.now(),
      topText: topText.text,
      bottomText: bottomText.text
    };
    const updated = [newMeme, ...history].slice(0, 10);
    setHistory(updated);
    localStorage.setItem('meme_history', JSON.stringify(updated));
  };

  const handleMagicCaption = async () => {
    if (!imageUrl) return;
    setIsGenerating(true);
    setShowSuggestions(true);
    try {
      const result = await generateMagicCaptions(imageUrl, humorStyle, getHistoryContext());
      setSuggestions(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRewrite = async (target: 'top' | 'bottom', rewriteStyle: string) => {
    const originalText = target === 'top' ? topText.text : bottomText.text;
    if (!originalText) return;

    setIsRewriting(target);
    try {
      const rewritten = await rewriteCaption(originalText, rewriteStyle);
      if (target === 'top') {
        setTopText(prev => ({ ...prev, text: rewritten }));
      } else {
        setBottomText(prev => ({ ...prev, text: rewritten }));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsRewriting(null);
    }
  };

  const handleMagicEdit = async () => {
    if (!imageUrl || !magicPrompt) return;
    setIsEditingImage(true);
    try {
      const edited = await editMemeImage(imageUrl, magicPrompt);
      if (edited) {
        setImageUrl(edited);
        setShowMagicEdit(false);
        setMagicPrompt('');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsEditingImage(false);
    }
  };

  const handleStickerify = async () => {
    if (!imageUrl) return;
    setIsEditingImage(true);
    try {
      const edited = await editMemeImage(imageUrl, "Convert the main subject of this image into a high-quality sticker with a white border and transparent-looking background. Remove the original background.");
      if (edited) {
        setImageUrl(edited);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsEditingImage(false);
    }
  };

  const handleObjectCutout = async () => {
    if (!imageUrl) return;
    setIsEditingImage(true);
    try {
      const edited = await editMemeImage(imageUrl, "Identify the most prominent objects in this image and create high-quality sticker cutouts for each. Arrange them clearly on a transparent-looking background with clean white borders. Remove all original background elements.");
      if (edited) {
        setImageUrl(edited);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsEditingImage(false);
    }
  };

  const handleMakeItViral = async () => {
    if (!imageUrl) return;
    setIsViralizing(true);
    try {
      const result = await makeItViral(imageUrl, topText.text, bottomText.text);
      setTopText(prev => ({ ...prev, text: result.topText }));
      setBottomText(prev => ({ ...prev, text: result.bottomText }));
      setViralResult({
        hashtags: result.hashtags,
        explanation: result.explanation
      });
    } catch (error) {
      console.error(error);
    } finally {
      setIsViralizing(false);
    }
  };

  const generateMemeDataUrl = async (options?: {
    maxDimension?: number;
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  }): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!containerRef.current || !imageUrl) return resolve(null);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = imageUrl;

      img.onload = () => {
        if (!ctx) return resolve(null);

        const maxDim = options?.maxDimension || 900;
        let targetWidth = img.width || 800;
        let targetHeight = img.height || 600;

        if (targetWidth > maxDim || targetHeight > maxDim) {
          if (targetWidth > targetHeight) {
            targetHeight = Math.round((targetHeight * maxDim) / targetWidth);
            targetWidth = maxDim;
          } else {
            targetWidth = Math.round((targetWidth * maxDim) / targetHeight);
            targetHeight = maxDim;
          }
        }

        const padding = style === 'modern' ? Math.round(targetWidth * 0.16) : 0;
        canvas.width = targetWidth;
        canvas.height = targetHeight + padding;

        if (style === 'modern') {
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, padding, targetWidth, targetHeight);
        } else {
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        }

        const drawText = (element: TextElement, isTop: boolean) => {
          if (!element.text) return;
          const containerWidth = containerRef.current?.clientWidth || 500;
          const scale = targetWidth / containerWidth;
          const scaledFontSize = element.fontSize * scale;
          ctx.font = `bold ${scaledFontSize}px Anton, sans-serif`;
          ctx.fillStyle = element.color;
          ctx.strokeStyle = element.outlineColor;
          ctx.lineWidth = Math.max(2, scaledFontSize / 15);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const x = (element.x / 100) * canvas.width;
          const y = (element.y / 100) * targetHeight + (isTop && style === 'modern' ? 0 : padding);
          ctx.strokeText(element.text.toUpperCase(), x, y);
          ctx.fillText(element.text.toUpperCase(), x, y);
        };

        drawText(topText, true);
        drawText(bottomText, false);

        const format = options?.format || 'image/jpeg';
        const quality = options?.quality !== undefined ? options.quality : 0.82;

        let resultUrl = canvas.toDataURL(format, quality);

        // Enforce maximum size safety (Firestore 1MB limit)
        if (resultUrl.length > 700000) {
          resultUrl = canvas.toDataURL('image/jpeg', 0.65);
        }

        resolve(resultUrl);
      };

      img.onerror = () => {
        resolve(null);
      };
    });
  };

  const handleSaveToFeed = async () => {
    if (!auth.currentUser) {
      alert("Please sign in to share memes!");
      return;
    }

    setIsSaving(true);
    try {
      // Compress to crisp web resolution safely under Firestore 1MB limit
      const dataUrl = await generateMemeDataUrl({
        maxDimension: 850,
        format: 'image/jpeg',
        quality: 0.82
      });
      if (!dataUrl) throw new Error("Failed to generate meme image");

      await addDoc(collection(db, 'memes'), {
        dataUrl,
        topText: topText.text,
        bottomText: bottomText.text,
        style,
        authorId: auth.currentUser.uid,
        authorName: auth.currentUser.displayName,
        authorPhoto: auth.currentUser.photoURL,
        createdAt: serverTimestamp(),
        timestamp: Date.now(),
        likesCount: 0,
        remixCount: 0,
        isPublic: true,
        challengeId: challengeId || null,
        hashtags: viralResult?.hashtags || []
      });

      alert("Meme shared to feed! 🚀");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'memes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleShare = async () => {
    const dataUrl = await generateMemeDataUrl({
      maxDimension: 1200,
      format: 'image/png'
    });
    if (!dataUrl) return;

    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], 'meme.png', { type: 'image/png' });
      
      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: 'Check out my AI Meme!',
          text: `Generated with MemeMagic AI ${viralResult?.hashtags.join(' ') || ''}`,
        });
      } else {
        downloadMeme();
      }
    } catch (error: any) {
      if (error?.name === 'AbortError' || error?.message?.includes('canceled') || error?.message?.includes('cancelled')) {
        return;
      }
      console.error('Error sharing:', error);
      downloadMeme();
    }
  };

  const applySuggestion = (idea: MemeIdea) => {
    setStyle(idea.style);
    setTopText(prev => ({ ...prev, text: idea.topText }));
    setBottomText(prev => ({ ...prev, text: idea.bottomText }));
    setShowSuggestions(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    if (dragging === 'top') {
      setTopText(prev => ({ ...prev, x, y }));
    } else {
      setBottomText(prev => ({ ...prev, x, y }));
    }
  };

  const downloadMeme = async () => {
    const dataUrl = await generateMemeDataUrl({
      maxDimension: 1400,
      format: 'image/png'
    });
    if (!dataUrl) return;

    saveToHistory(dataUrl);
    
    const link = document.createElement('a');
    link.download = 'meme.png';
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="flex flex-col xl:flex-row gap-8 items-start max-w-7xl mx-auto w-full">
      {/* Preview Area */}
      <div className="flex-1 w-full space-y-4">
        <div 
          ref={containerRef}
          onMouseMove={handleMouseMove}
          onMouseUp={() => setDragging(null)}
          onMouseLeave={() => setDragging(null)}
          className={cn(
            "relative w-full bg-black rounded-xl overflow-hidden shadow-2xl border-4 border-black select-none",
            style === 'modern' ? 'aspect-[4/5]' : 'aspect-square'
          )}
        >
          {imageUrl ? (
            <div className="flex flex-col h-full">
              {style === 'modern' && (
                <div className="bg-white p-4 min-h-[100px] flex items-center justify-center border-b-2 border-black">
                   <p className={cn(
                     "text-black font-bold text-xl text-center uppercase",
                     isAnimated && "animate-bounce"
                   )}>{topText.text}</p>
                </div>
              )}
              <div className="relative flex-1 bg-gray-900 overflow-hidden">
                <img 
                  src={imageUrl} 
                  alt="Meme base" 
                  className={cn(
                    "w-full h-full object-contain",
                    isAnimated && "animate-pulse"
                  )}
                  referrerPolicy="no-referrer"
                />
                
                {/* Draggable Text Elements (Classic Style) */}
                {style === 'classic' && (
                  <>
                    <div 
                      onMouseDown={() => setDragging('top')}
                      className={cn(
                        "absolute cursor-move p-2 group",
                        dragging === 'top' ? 'ring-2 ring-[#00FF00]' : 'hover:ring-1 hover:ring-white/50'
                      )}
                      style={{ left: `${topText.x}%`, top: `${topText.y}%`, transform: 'translate(-50%, -50%)' }}
                    >
                      <h2 
                        className={cn(
                          "meme-text text-center whitespace-nowrap",
                          isAnimated && "animate-bounce"
                        )}
                        style={{ fontSize: `${topText.fontSize}px`, color: topText.color }}
                      >
                        {topText.text || 'TOP TEXT'}
                      </h2>
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Move size={16} className="text-white drop-shadow-md" />
                      </div>
                    </div>

                    <div 
                      onMouseDown={() => setDragging('bottom')}
                      className={cn(
                        "absolute cursor-move p-2 group",
                        dragging === 'bottom' ? 'ring-2 ring-[#00FF00]' : 'hover:ring-1 hover:ring-white/50'
                      )}
                      style={{ left: `${bottomText.x}%`, top: `${bottomText.y}%`, transform: 'translate(-50%, -50%)' }}
                    >
                      <h2 
                        className={cn(
                          "meme-text text-center whitespace-nowrap",
                          isAnimated && "animate-bounce"
                        )}
                        style={{ fontSize: `${bottomText.fontSize}px`, color: bottomText.color }}
                      >
                        {bottomText.text || 'BOTTOM TEXT'}
                      </h2>
                      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Move size={16} className="text-white drop-shadow-md" />
                      </div>
                    </div>
                  </>
                )}

                {style === 'modern' && (
                   <div 
                    onMouseDown={() => setDragging('bottom')}
                    className={cn(
                      "absolute cursor-move p-2 group",
                      dragging === 'bottom' ? 'ring-2 ring-[#00FF00]' : 'hover:ring-1 hover:ring-white/50'
                    )}
                    style={{ left: `${bottomText.x}%`, top: `${bottomText.y}%`, transform: 'translate(-50%, -50%)' }}
                  >
                    <h2 
                      className={cn(
                        "meme-text text-center whitespace-nowrap",
                        isAnimated && "animate-bounce"
                      )}
                      style={{ fontSize: `${bottomText.fontSize}px`, color: bottomText.color }}
                    >
                      {bottomText.text}
                    </h2>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-full flex flex-col items-center justify-center text-white/40 cursor-pointer hover:bg-white/5 transition-colors"
            >
              <Upload size={48} className="mb-4" />
              <p className="text-lg font-medium">Upload an image to start</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={onReset}
            className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 bg-white border-2 border-black rounded-lg font-bold hover:bg-gray-50 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          >
            <Trash2 size={18} />
            Reset
          </button>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 bg-white border-2 border-black rounded-lg font-bold hover:bg-gray-50 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          >
            <History size={18} />
            History
          </button>
          <button
            disabled={!imageUrl}
            onClick={() => setIsAnimated(!isAnimated)}
            className={cn(
              "flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 border-2 border-black rounded-lg font-bold transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]",
              isAnimated ? "bg-yellow-400" : "bg-white"
            )}
          >
            {isAnimated ? <Pause size={18} /> : <Play size={18} />}
            {isAnimated ? 'Static' : 'Motion'}
          </button>
          <button
            disabled={!imageUrl}
            onClick={handleShare}
            className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 bg-white border-2 border-black rounded-lg font-bold hover:bg-gray-50 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          >
            <Share2 size={18} />
            Share
          </button>
          <button
            disabled={!imageUrl || isSaving}
            onClick={handleSaveToFeed}
            className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 text-white border-2 border-black rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          >
            {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Globe size={18} />}
            {isSaving ? 'Saving...' : 'Post'}
          </button>
          <button
            disabled={!imageUrl}
            onClick={downloadMeme}
            className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-3 px-4 bg-[#00FF00] border-2 border-black rounded-lg font-bold hover:bg-[#00E600] disabled:opacity-50 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
          >
            <Download size={18} />
            Save
          </button>
        </div>
      </div>

      {/* Controls Area */}
      <div className="w-full xl:w-96 space-y-6">
        {/* Viral Optimizer */}
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-white">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={20} className="text-yellow-400" />
            <h3 className="font-bold text-lg uppercase tracking-tight">Viral Optimizer</h3>
          </div>
          <p className="text-xs font-bold mb-4 opacity-80 uppercase tracking-wider">
            Analyze trends & improve engagement
          </p>
          <button
            disabled={!imageUrl || isViralizing}
            onClick={handleMakeItViral}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-white text-black rounded-lg font-black uppercase tracking-tighter hover:bg-yellow-400 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] active:translate-x-[2px] active:translate-y-[2px]"
          >
            {isViralizing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
            {isViralizing ? 'Optimizing...' : 'Make It Viral'}
          </button>

          <AnimatePresence>
            {viralResult && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                className="mt-4 space-y-3 overflow-hidden"
              >
                <div className="bg-black/20 p-3 rounded-lg border border-white/10">
                  <div className="flex items-center gap-2 mb-1">
                    <Info size={14} className="text-yellow-400" />
                    <span className="text-[10px] font-black uppercase">AI Strategy</span>
                  </div>
                  <p className="text-[11px] leading-relaxed italic opacity-90">
                    {viralResult.explanation}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {viralResult.hashtags.map(tag => (
                    <span key={tag} className="text-[10px] font-black bg-white/10 px-2 py-0.5 rounded border border-white/5">
                      {tag}
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="bg-white border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-2 mb-4">
            <Palette size={20} />
            <h3 className="font-bold text-lg uppercase tracking-tight">Humor Style</h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {HUMOR_STYLES.map((s) => (
              <button
                key={s.id}
                onClick={() => setHumorStyle(s.id)}
                className={cn(
                  "flex flex-col items-center justify-center p-2 rounded-lg border-2 transition-all gap-1",
                  humorStyle === s.id 
                    ? "bg-black text-white border-black" 
                    : "bg-white text-gray-500 border-gray-100 hover:border-black hover:text-black"
                )}
              >
                <s.icon size={16} />
                <span className="text-[10px] font-bold uppercase">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Magic Edit */}
        <div className="bg-white border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Wand2 size={20} />
              <h3 className="font-bold text-lg uppercase tracking-tight">Magic Edit</h3>
            </div>
            <button 
              onClick={() => setShowMagicEdit(!showMagicEdit)}
              className="text-xs font-bold uppercase underline"
            >
              {showMagicEdit ? 'Hide' : 'Show'}
            </button>
          </div>
          
          <AnimatePresence>
            {showMagicEdit && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="space-y-3 overflow-hidden"
              >
                <textarea
                  value={magicPrompt}
                  onChange={(e) => setMagicPrompt(e.target.value)}
                  placeholder="e.g., Remove background and put cat in space"
                  className="w-full px-3 py-2 border-2 border-black rounded-md text-sm h-20 resize-none"
                />
                <div className="flex gap-2">
                  <button
                    disabled={!imageUrl || !magicPrompt || isEditingImage}
                    onClick={handleMagicEdit}
                    className="flex-1 flex flex-col items-center justify-center gap-1 py-3 px-2 bg-black text-white rounded-lg font-bold hover:bg-gray-800 disabled:opacity-50 transition-all group"
                  >
                    {isEditingImage ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} className="group-hover:scale-110 transition-transform" />}
                    <span className="text-[10px] uppercase tracking-tighter">Magic Edit</span>
                  </button>
                  <button
                    disabled={!imageUrl || isEditingImage}
                    onClick={handleStickerify}
                    className="flex-1 flex flex-col items-center justify-center gap-1 py-3 px-2 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 disabled:opacity-50 transition-all group"
                    title="Turn into Sticker"
                  >
                    {isEditingImage ? <Loader2 className="animate-spin" size={18} /> : <Scissors size={18} className="group-hover:scale-110 transition-transform" />}
                    <span className="text-[10px] uppercase tracking-tighter">Stickerify</span>
                  </button>
                  <button
                    disabled={!imageUrl || isEditingImage}
                    onClick={handleObjectCutout}
                    className="flex-1 flex flex-col items-center justify-center gap-1 py-3 px-2 bg-indigo-500 text-white rounded-lg font-bold hover:bg-indigo-600 disabled:opacity-50 transition-all group"
                    title="AI Object Cutout"
                  >
                    {isEditingImage ? <Loader2 className="animate-spin" size={18} /> : <Target size={18} className="group-hover:scale-110 transition-transform" />}
                    <span className="text-[10px] uppercase tracking-tighter">AI Cutout</span>
                  </button>
                </div>
                <p className="text-[9px] text-gray-400 font-black text-center mt-2 uppercase tracking-[0.2em]">
                  Gemini-Powered Magic Tools
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Style & Text Controls */}
        <div className="bg-white border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Layout size={20} />
              <h3 className="font-bold text-lg uppercase tracking-tight">Layout</h3>
            </div>
            <div className="flex bg-gray-100 p-1 rounded-lg border-2 border-black">
              <button 
                onClick={() => setStyle('classic')}
                className={cn("px-3 py-1 text-xs font-bold rounded-md transition-all", style === 'classic' ? 'bg-black text-white' : 'text-gray-500 hover:text-black')}
              >
                CLASSIC
              </button>
              <button 
                onClick={() => setStyle('modern')}
                className={cn("px-3 py-1 text-xs font-bold rounded-md transition-all", style === 'modern' ? 'bg-black text-white' : 'text-gray-500 hover:text-black')}
              >
                MODERN
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {/* Top Text Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold uppercase text-gray-400">Top Text</label>
                  {dictatingField === 'top' && (
                    <span className="flex items-center gap-1 text-[10px] font-black uppercase text-red-500 bg-red-50 px-1.5 py-0.5 rounded animate-pulse border border-red-200">
                      <Radio size={10} /> Listening...
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                   <input 
                    type="color" 
                    value={topText.color} 
                    onChange={(e) => setTopText(prev => ({ ...prev, color: e.target.value }))}
                    className="w-6 h-6 border-2 border-black rounded cursor-pointer"
                  />
                </div>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={topText.text}
                  onChange={(e) => setTopText(prev => ({ ...prev, text: e.target.value }))}
                  placeholder="TOP TEXT (OR TAP MIC TO DICTATE)"
                  className={cn(
                    "w-full px-3 py-2 border-2 border-black rounded-md focus:ring-2 focus:ring-[#00FF00] font-mono text-sm uppercase pr-16",
                    dictatingField === 'top' && "border-red-500 ring-2 ring-red-400 bg-red-50/40"
                  )}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startInlineDictation('top')}
                    title={dictatingField === 'top' ? "Stop dictating" : "Voice dictate Top Text"}
                    className={cn(
                      "p-1 rounded transition-colors",
                      dictatingField === 'top' 
                        ? "bg-red-500 text-white animate-pulse" 
                        : "hover:bg-gray-100 text-gray-600 hover:text-black"
                    )}
                  >
                    <Mic size={15} />
                  </button>
                  <div className="group relative">
                    <button className="p-1 hover:bg-gray-100 rounded text-gray-600 hover:text-black" title="Rewrite style">
                      <Scissors size={14} />
                    </button>
                    <div className="absolute right-0 top-full mt-1 bg-white border-2 border-black rounded-lg shadow-lg hidden group-hover:block z-50 w-32 p-1">
                      {REWRITE_STYLES.map(s => (
                        <button
                          key={s.id}
                          onClick={() => handleRewrite('top', s.id)}
                          className="w-full text-left px-2 py-1 text-[10px] font-bold hover:bg-gray-100 rounded uppercase"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <input
                type="range" min="20" max="100" value={topText.fontSize}
                onChange={(e) => setTopText(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
                className="w-full accent-black"
              />
            </div>

            {/* Bottom Text Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold uppercase text-gray-400">Bottom Text</label>
                  {dictatingField === 'bottom' && (
                    <span className="flex items-center gap-1 text-[10px] font-black uppercase text-red-500 bg-red-50 px-1.5 py-0.5 rounded animate-pulse border border-red-200">
                      <Radio size={10} /> Listening...
                    </span>
                  )}
                </div>
                <input 
                  type="color" 
                  value={bottomText.color} 
                  onChange={(e) => setBottomText(prev => ({ ...prev, color: e.target.value }))}
                  className="w-6 h-6 border-2 border-black rounded cursor-pointer"
                />
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={bottomText.text}
                  onChange={(e) => setBottomText(prev => ({ ...prev, text: e.target.value }))}
                  placeholder="BOTTOM TEXT (OR TAP MIC TO DICTATE)"
                  className={cn(
                    "w-full px-3 py-2 border-2 border-black rounded-md focus:ring-2 focus:ring-[#00FF00] font-mono text-sm uppercase pr-16",
                    dictatingField === 'bottom' && "border-red-500 ring-2 ring-red-400 bg-red-50/40"
                  )}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startInlineDictation('bottom')}
                    title={dictatingField === 'bottom' ? "Stop dictating" : "Voice dictate Bottom Text"}
                    className={cn(
                      "p-1 rounded transition-colors",
                      dictatingField === 'bottom' 
                        ? "bg-red-500 text-white animate-pulse" 
                        : "hover:bg-gray-100 text-gray-600 hover:text-black"
                    )}
                  >
                    <Mic size={15} />
                  </button>
                  <div className="group relative">
                    <button className="p-1 hover:bg-gray-100 rounded text-gray-600 hover:text-black" title="Rewrite style">
                      <Scissors size={14} />
                    </button>
                    <div className="absolute right-0 top-full mt-1 bg-white border-2 border-black rounded-lg shadow-lg hidden group-hover:block z-50 w-32 p-1">
                      {REWRITE_STYLES.map(s => (
                        <button
                          key={s.id}
                          onClick={() => handleRewrite('bottom', s.id)}
                          className="w-full text-left px-2 py-1 text-[10px] font-bold hover:bg-gray-100 rounded uppercase"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <input
                type="range" min="20" max="100" value={bottomText.fontSize}
                onChange={(e) => setBottomText(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
                className="w-full accent-black"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleMagicCaption}
                disabled={!imageUrl || isGenerating}
                className="flex-1 flex items-center justify-center gap-2 py-4 px-4 bg-black text-white rounded-lg font-bold hover:bg-gray-800 disabled:opacity-50 transition-all group relative overflow-hidden shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
              >
                <Sparkles size={20} className={cn("transition-transform group-hover:scale-125", isGenerating && "animate-spin")} />
                {isGenerating ? 'Analyzing...' : (suggestions.length > 0 ? 'Remix' : 'Magic AI')}
              </button>
              <button
                onClick={() => setShowVoiceStudio(true)}
                disabled={!imageUrl || isGenerating}
                className="flex-1 flex items-center justify-center gap-2 py-4 px-4 bg-[#00FF00] text-black border-2 border-black rounded-lg font-bold hover:bg-[#00E600] disabled:opacity-50 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
                title="Open Voice to Meme Studio"
              >
                <Mic size={20} className="animate-pulse" />
                <span>Voice Meme</span>
              </button>
            </div>
          </div>
        </div>

        {/* AI Suggestions */}
        <AnimatePresence>
          {showSuggestions && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm uppercase tracking-tight flex items-center gap-2">
                  <Sparkles size={16} className="text-yellow-500" />
                  AI Suggestions
                </h3>
                <button onClick={() => setShowSuggestions(false)} className="text-gray-400 hover:text-black">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2">
                {isGenerating ? (
                  <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                    <Loader2 className="animate-spin mb-2" />
                    <p className="text-xs font-medium">Analyzing context...</p>
                  </div>
                ) : (
                  suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => applySuggestion(s)}
                      className="w-full text-left p-3 border-2 border-transparent hover:border-black hover:bg-gray-50 rounded-lg transition-all group"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-gray-100 rounded border border-gray-200 group-hover:bg-black group-hover:text-white group-hover:border-black transition-colors">
                          {s.format}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-gray-400">
                          {s.style}
                        </span>
                        {s.detectedTone && (
                          <span className="text-[10px] font-bold uppercase text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                            {s.detectedTone}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1">
                        {s.topText && <p className="text-xs font-bold uppercase line-clamp-1">{s.topText}</p>}
                        {s.bottomText && <p className="text-xs font-medium text-gray-500 line-clamp-1 italic">{s.bottomText}</p>}
                        {!s.topText && !s.bottomText && <p className="text-xs text-gray-400 italic">Empty caption</p>}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* History Panel */}
        <AnimatePresence>
          {showHistory && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white border-2 border-black p-6 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm uppercase tracking-tight">Recent Memes</h3>
                <button onClick={() => setShowHistory(false)} className="text-gray-400 hover:text-black">
                  <X size={16} />
                </button>
              </div>
              
              {history.length === 0 ? (
                <p className="text-center py-8 text-gray-400 text-xs font-medium">No saved memes yet</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {history.map((meme) => (
                    <div key={meme.id} className="relative group aspect-square border-2 border-black rounded-lg overflow-hidden">
                      <img src={meme.dataUrl} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <a href={meme.dataUrl} download="meme.png" className="p-1.5 bg-white rounded-full hover:scale-110 transition-transform">
                          <Download size={14} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <input
          type="file" ref={fileInputRef}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (ev) => setImageUrl(ev.target?.result as string);
              reader.readAsDataURL(file);
            }
          }}
          accept="image/*" className="hidden"
        />

        {/* Voice-to-Text Meme Studio Modal */}
        <VoiceCaptionModal
          isOpen={showVoiceStudio}
          onClose={() => setShowVoiceStudio(false)}
          imageUrl={imageUrl}
          humorStyle={humorStyle}
          historyContext={getHistoryContext()}
          onApplyCaption={(top, bottom, format, newStyle) => {
            if (newStyle) setStyle(newStyle);
            setTopText(prev => ({ ...prev, text: top }));
            setBottomText(prev => ({ ...prev, text: bottom }));
          }}
          onDictateTop={(text) => {
            setTopText(prev => ({ ...prev, text: text.toUpperCase() }));
          }}
          onDictateBottom={(text) => {
            setBottomText(prev => ({ ...prev, text: text.toUpperCase() }));
          }}
        />
      </div>
    </div>
  );
};
