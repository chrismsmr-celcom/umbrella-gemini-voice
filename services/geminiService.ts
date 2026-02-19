
import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceName, TTSRequest } from "../types";
import { decodeBase64, decodePCMToAudioBuffer } from "./audioUtils";
import { SAMPLE_RATE } from "../constants";

export class GeminiTTSService {
  // Guidelines: Create a new GoogleGenAI instance right before making an API call to ensure it always uses the most up-to-date API key.

  async synthesize(request: TTSRequest): Promise<AudioBuffer> {
    const model = "gemini-2.5-flash-preview-tts";
    
    // Fix: Instantiate GoogleGenAI here right before making the request as per SDK guidelines.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let config: any = {
      responseModalities: [Modality.AUDIO],
    };

    if (request.isDialogue && request.dialogueSpeakers && request.dialogueSpeakers.length >= 2) {
      config.speechConfig = {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: request.dialogueSpeakers.map(s => ({
            speaker: s.name,
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: s.voice }
            }
          }))
        }
      };
    } else {
      config.speechConfig = {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: request.voice }
        }
      };
    }

    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: request.text }] }],
      config
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("No audio data received from Gemini API");
    }

    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: SAMPLE_RATE
    });

    const pcmData = decodeBase64(base64Audio);
    return await decodePCMToAudioBuffer(pcmData, audioContext, SAMPLE_RATE, 1);
  }
}

export const ttsService = new GeminiTTSService();
