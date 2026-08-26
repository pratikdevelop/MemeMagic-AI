import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, MicOff, Sparkles, X, Volume2, ArrowUp, ArrowDown, 
  RotateCcw, Loader2, Check, Radio, HelpCircle, Flame, MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { convertVoiceTextToMemeCaptions, generateVoiceMeme } from '../services/gemini';
import { HumorStyle, MemeIdea, MemeStyle } from '../types';
import { cn } from '../utils';

interface VoiceCaptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  humorStyle: HumorStyle;
  historyContext: string;
  onApplyCaption: (topText: string, bottomText: string, format?: string, style?: MemeStyle) => void;
  onDictateTop: (text: string) => void;
  onDictateBottom: (text: string) => void;
}

export const VoiceCaptionModal: React.FC<VoiceCaptionModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  humorStyle,
  historyContext,
  onApplyCaption,
  onDictateTop,
  onDictateBottom,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedIdeas, setGeneratedIdeas] = useState<MemeIdea[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [activeTab, setActiveTab] = useState<'ai' | 'direct'>('ai');
  const [selectedHumor, setSelectedHumor] = useState<HumorStyle>(humorStyle);
  const [appliedIndex, setAppliedIndex] = useState<number | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<any>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  useEffect(() => {
    setSelectedHumor(humorStyle);
  }, [humorStyle]);

  // Clean up on unmount or close
  useEffect(() => {
    if (!isOpen) {
      stopRecordingSession();
      setTranscript('');
      setInterimTranscript('');
      setGeneratedIdeas([]);
      setRecordingSeconds(0);
      setAppliedIndex(null);
    }
  }, [isOpen]);

  const startRecordingSession = async () => {
    setTranscript('');
    setInterimTranscript('');
    setGeneratedIdeas([]);
    setRecordingSeconds(0);
    setAppliedIndex(null);

    try {
      // 1. Start Audio Stream & Visualizer
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      // Audio Level Analyzer for visualizer
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyserRef.current = analyser;
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateLevel = () => {
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const average = sum / dataArray.length;
            setAudioLevel(Math.min(100, Math.round((average / 128) * 100)));
            animFrameRef.current = requestAnimationFrame(updateLevel);
          }
        };
        updateLevel();
      } catch (err) {
        console.warn('AudioContext visualization not available:', err);
      }

      // 2. MediaRecorder as audio backup
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.start();

      // 3. Web Speech Recognition (if available)
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognitionRef.current = recognition;
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';

          recognition.onresult = (event: any) => {
            let final = '';
            let interim = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
              if (event.results[i].isFinal) {
                final += event.results[i][0].transcript;
              } else {
                interim += event.results[i][0].transcript;
              }
            }

            if (final) {
              setTranscript(prev => (prev ? `${prev} ${final}` : final).trim());
            }
            setInterimTranscript(interim);
          };

          recognition.onerror = (e: any) => {
            console.warn('SpeechRecognition error:', e.error);
          };

          recognition.start();
        } catch (speechErr) {
          console.warn('SpeechRecognition start failed:', speechErr);
        }
      }

      setIsRecording(true);

      // Start elapsed timer
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds(sec => sec + 1);
      }, 1000);

    } catch (err) {
      console.error('Microphone access error:', err);
      alert('Could not access microphone. Please allow microphone permissions in your browser.');
      setIsRecording(false);
    }
  };

  const stopRecordingSession = () => {
    setIsRecording(false);

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop());
      audioStreamRef.current = null;
    }

    setAudioLevel(0);
  };

  const handleGenerateCaptionsFromVoice = async () => {
    stopRecordingSession();

    const fullTranscript = (transcript + (interimTranscript ? ` ${interimTranscript}` : '')).trim();
    setIsProcessing(true);

    try {
      let ideas: MemeIdea[] = [];

      // If we have text from Web Speech API, use high-speed conversion
      if (fullTranscript.length > 2) {
        ideas = await convertVoiceTextToMemeCaptions(
          fullTranscript,
          imageUrl,
          selectedHumor,
          historyContext
        );
      } else if (audioChunksRef.current.length > 0 && imageUrl) {
        // Fallback to Gemini multimodal audio
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(audioBlob);
        });
        const base64Audio = await base64Promise;
        ideas = await generateVoiceMeme(imageUrl, base64Audio, selectedHumor, historyContext);
      } else {
        // Sample prompt if silent
        ideas = await convertVoiceTextToMemeCaptions(
          "When you record your voice for a meme and forget what you were going to say",
          imageUrl,
          selectedHumor,
          historyContext
        );
      }

      setGeneratedIdeas(ideas);
    } catch (err) {
      console.error('Error generating voice captions:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyIdea = (idea: MemeIdea, index: number) => {
    setAppliedIndex(index);
    onApplyCaption(idea.topText, idea.bottomText, idea.format, idea.style);
    setTimeout(() => {
      onClose();
    }, 600);
  };

  const currentSpokenText = (transcript + (interimTranscript ? ` ${interimTranscript}` : '')).trim();

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 15 }}
          className="relative w-full max-w-2xl bg-white border-4 border-black rounded-2xl shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 bg-[#00FF00] border-b-4 border-black">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black text-[#00FF00] rounded-lg border-2 border-black">
                <Mic size={22} className="animate-pulse" />
              </div>
              <div>
                <h2 className="text-xl font-display uppercase tracking-tight text-black">
                  Voice-to-Meme Studio
                </h2>
                <p className="text-xs font-bold text-black/80">
                  Speak your thought &amp; let AI transform it into hilarious captions
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 bg-white text-black border-2 border-black rounded-lg hover:bg-gray-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* Record Section */}
            <div className="flex flex-col items-center justify-center p-6 bg-gray-50 border-3 border-black rounded-2xl relative overflow-hidden">
              {/* Pulse waves when recording */}
              {isRecording && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30">
                  <div 
                    className="w-48 h-48 bg-red-400 rounded-full animate-ping"
                    style={{ animationDuration: '1.5s' }}
                  />
                  <div 
                    className="w-36 h-36 bg-red-500 rounded-full animate-pulse" 
                    style={{ transform: `scale(${1 + audioLevel * 0.008})` }}
                  />
                </div>
              )}

              {/* Central Mic Button */}
              <div className="relative z-10 flex flex-col items-center gap-3">
                <button
                  onClick={isRecording ? stopRecordingSession : startRecordingSession}
                  className={cn(
                    "w-24 h-24 rounded-full flex items-center justify-center border-4 border-black transition-all shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1",
                    isRecording 
                      ? "bg-red-500 text-white animate-bounce" 
                      : "bg-[#00FF00] text-black hover:bg-[#00E600] hover:scale-105"
                  )}
                >
                  {isRecording ? <MicOff size={40} /> : <Mic size={40} />}
                </button>

                <div className="text-center">
                  <span className={cn(
                    "inline-block px-3 py-1 text-xs font-black uppercase rounded-full border-2 border-black",
                    isRecording ? "bg-red-100 text-red-700 animate-pulse" : "bg-white text-gray-700"
                  )}>
                    {isRecording 
                      ? `Recording: ${Math.floor(recordingSeconds / 60)}:${(recordingSeconds % 60).toString().padStart(2, '0')}` 
                      : "Click to Speak"}
                  </span>
                </div>
              </div>

              {/* Real-time Audio Level Bar */}
              {isRecording && (
                <div className="w-full max-w-xs mt-4">
                  <div className="w-full h-3 bg-gray-200 border-2 border-black rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-[#00FF00] via-yellow-400 to-red-500 transition-all duration-75"
                      style={{ width: `${Math.max(8, audioLevel)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Live Transcript Box */}
            <div className="border-3 border-black rounded-xl p-4 bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-gray-200">
                <div className="flex items-center gap-2">
                  <Radio size={16} className={isRecording ? "text-red-500 animate-pulse" : "text-gray-400"} />
                  <span className="text-xs font-black uppercase tracking-wider text-gray-600">
                    {isRecording ? "Live Spoken Transcript" : "Transcribed Text"}
                  </span>
                </div>
                {currentSpokenText && (
                  <button 
                    onClick={() => { setTranscript(''); setInterimTranscript(''); }}
                    className="text-[10px] font-bold text-gray-400 hover:text-black uppercase"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="min-h-[60px] flex items-center">
                {currentSpokenText ? (
                  <p className="text-base font-bold text-black leading-relaxed">
                    &ldquo;{transcript} <span className="text-gray-400 italic">{interimTranscript}</span>&rdquo;
                  </p>
                ) : (
                  <p className="text-sm font-medium text-gray-400 italic">
                    {isRecording ? "Listening... say whatever funny thought is on your mind!" : "Tap the microphone above and speak. E.g., 'When you finish the code and it works on the first try.'"}
                  </p>
                )}
              </div>
            </div>

            {/* Humor Style Selector for Voice Conversion */}
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wide text-gray-600 flex items-center gap-1.5">
                <Flame size={14} className="text-orange-500" />
                Choose AI Humor Vibe:
              </label>
              <div className="grid grid-cols-5 gap-2">
                {(['Sarcastic', 'Wholesome', 'Dark', 'Absurdist', 'Literal'] as HumorStyle[]).map((vibe) => (
                  <button
                    key={vibe}
                    onClick={() => setSelectedHumor(vibe)}
                    className={cn(
                      "py-2 px-1 text-[11px] font-black uppercase rounded-lg border-2 transition-all text-center truncate",
                      selectedHumor === vibe 
                        ? "bg-black text-[#00FF00] border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" 
                        : "bg-white text-gray-600 border-gray-200 hover:border-black"
                    )}
                  >
                    {vibe}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={handleGenerateCaptionsFromVoice}
                disabled={isProcessing || (!currentSpokenText && !isRecording && audioChunksRef.current.length === 0)}
                className="flex-1 min-w-[180px] flex items-center justify-center gap-2 py-3 px-4 bg-black text-[#00FF00] border-3 border-black rounded-xl font-black uppercase tracking-tight hover:bg-gray-900 disabled:opacity-50 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
              >
                {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span>{isProcessing ? "AI Memeifying..." : "Memeify with AI"}</span>
              </button>

              <button
                disabled={!currentSpokenText}
                onClick={() => {
                  onDictateTop(currentSpokenText);
                  onClose();
                }}
                className="flex items-center gap-1.5 py-3 px-3 bg-white text-black border-2 border-black rounded-xl font-bold text-xs uppercase hover:bg-gray-50 disabled:opacity-40 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                title="Directly put speech in Top Text"
              >
                <ArrowUp size={14} />
                <span>Use as Top</span>
              </button>

              <button
                disabled={!currentSpokenText}
                onClick={() => {
                  onDictateBottom(currentSpokenText);
                  onClose();
                }}
                className="flex items-center gap-1.5 py-3 px-3 bg-white text-black border-2 border-black rounded-xl font-bold text-xs uppercase hover:bg-gray-50 disabled:opacity-40 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                title="Directly put speech in Bottom Text"
              >
                <ArrowDown size={14} />
                <span>Use as Bottom</span>
              </button>
            </div>

            {/* Generated AI Ideas List */}
            {generatedIdeas.length > 0 && (
              <div className="space-y-3 pt-3 border-t-3 border-black">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-1.5">
                    <Sparkles size={16} className="text-yellow-500" />
                    Generated Voice Memes ({generatedIdeas.length})
                  </h3>
                  <span className="text-[10px] font-bold uppercase text-gray-400">
                    Click any to apply instantly
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {generatedIdeas.map((idea, idx) => (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleApplyIdea(idea, idx)}
                      className={cn(
                        "text-left p-4 rounded-xl border-3 border-black transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] relative flex flex-col justify-between group",
                        appliedIndex === idx 
                          ? "bg-[#00FF00] border-black" 
                          : "bg-white hover:bg-yellow-50"
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-black text-white rounded">
                            {idea.format}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-gray-100 text-gray-700 rounded border border-gray-200">
                            {idea.style}
                          </span>
                          {idea.detectedTone && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-purple-100 text-purple-800 rounded">
                              {idea.detectedTone}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {idea.topText && (
                            <p className="text-sm font-black text-black uppercase tracking-tight line-clamp-2">
                              {idea.topText}
                            </p>
                          )}
                          {idea.bottomText && (
                            <p className="text-xs font-bold text-gray-700 italic uppercase line-clamp-2">
                              {idea.bottomText}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-gray-200 flex items-center justify-between text-xs font-black uppercase">
                        <span className="text-gray-400 group-hover:text-black">
                          {appliedIndex === idx ? "Applied!" : "Apply to Meme"}
                        </span>
                        {appliedIndex === idx ? (
                          <Check size={16} className="text-black" />
                        ) : (
                          <span className="text-black opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                        )}
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 bg-gray-100 border-t-3 border-black flex items-center justify-between">
            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Powered by Web Speech API &amp; Gemini Multimodal AI
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white text-black border-2 border-black rounded-lg font-bold text-xs uppercase hover:bg-gray-200 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
