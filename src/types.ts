export interface MemeTemplate {
  id: string;
  url: string;
  name: string;
  category: 'Trending' | 'Classic' | 'Animals' | 'Reactions' | string;
  tags?: string[];
}

export type MemeStyle = 'classic' | 'modern';
export type HumorStyle = 'Sarcastic' | 'Wholesome' | 'Dark' | 'Absurdist' | 'Literal';

export interface TextElement {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  outlineColor: string;
}

export interface MemeIdea {
  topText: string;
  bottomText: string;
  format: string;
  style: MemeStyle;
  detectedTone?: string;
}

export interface MemeState {
  imageUrl: string | null;
  style: MemeStyle;
  elements: {
    top: TextElement;
    bottom: TextElement;
  };
}

export interface SavedMeme {
  id: string;
  dataUrl: string;
  timestamp: number;
  topText?: string;
  bottomText?: string;
  authorId?: string;
  authorName?: string;
  authorPhoto?: string;
  likesCount?: number;
  remixCount?: number;
  isPublic?: boolean;
  challengeId?: string;
  hashtags?: string[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  humorStyle: HumorStyle;
  stats: {
    memesCreated: number;
    totalLikes: number;
    challengeWins: number;
  };
}

export interface Challenge {
  id: string;
  prompt: string;
  imageUrl: string;
  startTime: any;
  endTime: any;
  isActive: boolean;
}
