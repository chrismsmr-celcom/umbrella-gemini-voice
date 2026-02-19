
export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Zephyr = 'Zephyr',
  Fenrir = 'Fenrir'
}

export interface SpeakerConfig {
  name: string;
  voice: VoiceName;
}

export interface TTSRequest {
  text: string;
  voice: VoiceName;
  isDialogue: boolean;
  dialogueSpeakers?: SpeakerConfig[];
}

export interface AudioMetadata {
  duration: number;
  sampleRate: number;
  channels: number;
}
