export interface Movie {
  id: number;
  title: string;
  originalTitle: string;
  year: number;
  posterPath: string | null;
}

export interface Recommendation {
  id: number;
  title: string;
  year: number;
  posterPath: string | null;
  genres: string[];
  reason: string;
  trailerKey: string;
  matchPercentage: number;
}

export type UserMessage = {
  role: "user";
  text: string;
};

export type AssistantMessage = {
  role: "assistant";
  recommendations?: Recommendation[];
  introText?: string;
  isLoading?: boolean;
};

export type Message = UserMessage | AssistantMessage;
