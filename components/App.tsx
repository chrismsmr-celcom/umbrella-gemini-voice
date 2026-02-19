
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { VoiceName, TTSRequest, SpeakerConfig } from './types';
import { VOICES, SAMPLE_RATE } from './constants';
import { ttsService } from './services/geminiService';
import Visualizer from './components/Visualizer';
import CodeBlock from './components/CodeBlock';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'studio' | 'api'>('studio');
  const [text, setText] = useState('Bonjour! Voici comment vous pouvez utiliser ma voix directement dans votre propre application.');
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(VoiceName.Kore);
  const [isDialogue, setIsDialogue] = useState(false);
  const [speakers, setSpeakers] = useState<SpeakerConfig[]>([
    { name: 'Alice', voice: VoiceName.Kore },
    { name: 'Bob', voice: VoiceName.Puck }
  ]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: SAMPLE_RATE
    });
    analyserRef.current = audioContextRef.current.createAnalyser();
    analyserRef.current.fftSize = 2048;
    
    return () => {
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  const stopPlayback = useCallback(() => {
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch (e) {}
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const handleSynthesize = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    setError(null);
    stopPlayback();
    setAudioBuffer(null);

    try {
      const request: TTSRequest = {
        text,
        voice: selectedVoice,
        isDialogue,
        dialogueSpeakers: isDialogue ? speakers : undefined
      };
      const buffer = await ttsService.synthesize(request);
      setAudioBuffer(buffer);
      playBuffer(buffer);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la synthèse.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const playBuffer = (buffer: AudioBuffer) => {
    if (!audioContextRef.current || !analyserRef.current) return;
    if (audioContextRef.current.state === 'suspended') audioContextRef.current.resume();

    const source = audioContextRef.current.createBufferSource();
    source.buffer = buffer;
    source.connect(analyserRef.current);
    analyserRef.current.connect(audioContextRef.current.destination);
    source.onended = () => setIsPlaying(false);
    source.start(0);
    sourceNodeRef.current = source;
    setIsPlaying(true);
  };

  const updateSpeaker = (index: number, field: keyof SpeakerConfig, value: string) => {
    const newSpeakers = [...speakers];
    newSpeakers[index] = { ...newSpeakers[index], [field]: value };
    setSpeakers(newSpeakers);
  };

  const apiCodeSnippet = `
// 1. Installation: npm install @google/genai

import { GoogleGenAI, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: "VOTRE_CLE_API" });

async function synthesizeText(text, voiceName = "Kore") {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName }
        }
      }
    }
  });

  const base64Data = response.candidates[0].content.parts[0].inlineData.data;
  return base64Data; // Données PCM raw en base64
}
`;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-4 md:p-8 flex flex-col items-center">
      <header className="max-w-5xl w-full mb-8 text-center">
        <h1 className="text-4xl md:text-6xl font-extrabold font-outfit mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-600">
          Gemini TTS Studio
        </h1>
        <div className="flex justify-center gap-1 bg-gray-900 p-1 rounded-xl w-fit mx-auto border border-gray-800 mb-8">
          <button
            onClick={() => setActiveTab('studio')}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'studio' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
          >
            Studio
          </button>
          <button
            onClick={() => setActiveTab('api')}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'api' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
          >
            Intégration API
          </button>
        </div>
      </header>

      {activeTab === 'studio' ? (
        <main className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-2xl">
              <label className="block text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider">Texte</label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full h-48 bg-gray-800 border-none rounded-xl p-4 text-gray-100 focus:ring-2 focus:ring-blue-500 transition-all resize-none outline-none text-lg"
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="mode-dialogue" checked={isDialogue} onChange={(e) => setIsDialogue(e.target.checked)} className="w-5 h-5 rounded border-gray-700 bg-gray-800 text-blue-600" />
                  <label htmlFor="mode-dialogue" className="text-sm font-medium text-gray-300">Dialogue multi-voix</label>
                </div>
                <button
                  onClick={handleSynthesize}
                  disabled={isLoading || !text.trim()}
                  className="px-8 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center gap-2"
                >
                  {isLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent animate-spin rounded-full" /> : 'Générer l\'audio'}
                </button>
              </div>
            </div>
            <Visualizer analyser={analyserRef.current} isActive={isPlaying} />
            {audioBuffer && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex items-center justify-between animate-in zoom-in-95 duration-300">
                <div className="flex items-center gap-4">
                  <button onClick={() => isPlaying ? stopPlayback() : playBuffer(audioBuffer)} className="w-12 h-12 rounded-full bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white">
                    {isPlaying ? <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M5 4h3v12H5V4zm7 0h3v12h-3V4z"/></svg> : <svg className="w-6 h-6 ml-1" fill="currentColor" viewBox="0 0 20 20"><path d="M4.5 3L17 10L4.5 17V3Z"/></svg>}
                  </button>
                  <div>
                    <h4 className="font-bold">Audio prêt</h4>
                    <p className="text-xs text-gray-400">{audioBuffer.duration.toFixed(1)}s • {SAMPLE_RATE}Hz</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl sticky top-8">
              <h3 className="text-lg font-bold font-outfit mb-6">Configuration</h3>
              {!isDialogue ? (
                <div className="space-y-2">
                  {VOICES.map((v) => (
                    <button key={v.id} onClick={() => setSelectedVoice(v.id)} className={`w-full p-3 rounded-xl border text-left transition-all ${selectedVoice === v.id ? 'bg-blue-600/10 border-blue-600' : 'bg-gray-800 border-transparent hover:bg-gray-700'}`}>
                      <div className="font-bold text-sm">{v.name}</div>
                      <div className="text-[10px] text-gray-400">{v.description}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {speakers.map((s, i) => (
                    <div key={i} className="bg-gray-800 p-3 rounded-xl space-y-2 border border-gray-700">
                      <input value={s.name} onChange={(e) => updateSpeaker(i, 'name', e.target.value)} className="w-full bg-transparent text-xs font-bold border-none p-0 outline-none text-blue-400 uppercase" />
                      <select value={s.voice} onChange={(e) => updateSpeaker(i, 'voice', e.target.value as VoiceName)} className="w-full bg-gray-700 rounded p-1 text-xs outline-none">
                        {VOICES.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </main>
      ) : (
        <div className="max-w-4xl w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8 shadow-2xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-bold font-outfit">Utiliser comme une API</h2>
                <p className="text-gray-400 leading-relaxed">
                  Intégrez Gemini TTS dans votre propre site web.
                </p>
              </div>
              <div className="bg-green-500/10 border border-green-500/20 px-4 py-2 rounded-xl">
                <div className="text-[10px] font-bold text-green-500 uppercase tracking-widest mb-1">Status Freemium</div>
                <div className="text-sm font-semibold">15 Requêtes / min (Gratuit)</div>
              </div>
            </div>

            <div className="space-y-8">
              <section>
                <h3 className="text-lg font-bold text-blue-400 mb-2">1. Appel de base (JavaScript)</h3>
                <CodeBlock language="javascript" code={apiCodeSnippet.trim()} />
              </section>

              <section>
                <h3 className="text-lg font-bold text-blue-400 mb-2">2. Lecture de l'audio</h3>
                <p className="text-sm text-gray-400 mb-4">L'API renvoie des données PCM 16-bit. Voici comment les transformer en son :</p>
                <CodeBlock 
                  language="javascript" 
                  code={`
async function playPCM(base64Data) {
  const ctx = new AudioContext({ sampleRate: 24000 });
  const binary = atob(base64Data);
  const bytes = new Int16Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  
  const buffer = ctx.createBuffer(1, bytes.length, 24000);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < bytes.length; i++) channelData[i] = bytes[i] / 32768.0;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}`.trim()} 
                />
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
                <div className="bg-blue-600/10 border border-blue-500/20 rounded-2xl p-6">
                    <h4 className="font-bold text-blue-400 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Tarification
                    </h4>
                    <ul className="text-xs text-gray-300 space-y-2">
                      <li>• <strong>Gratuit :</strong> 0€ (limité à 15 RPM)</li>
                      <li>• <strong>Payant :</strong> Payez à l'utilisation si vous dépassez les limites.</li>
                    </ul>
                </div>
                <div className="bg-amber-600/10 border border-amber-500/20 rounded-2xl p-6">
                    <h4 className="font-bold text-amber-400 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Confidentialité
                    </h4>
                    <p className="text-[10px] text-gray-300">
                      En mode gratuit, Google peut utiliser les données pour améliorer ses services. En mode payant, vos données restent privées.
                    </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-16 text-center text-gray-500 text-sm max-w-4xl border-t border-gray-900 pt-8 w-full">
        Studio Gemini TTS &bull; {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default App;
