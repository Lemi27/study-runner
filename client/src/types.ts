export type Course = {
  id: string;
  name: string;
  userId: string;
};

export type Lecture = {
  id: string;
  name: string | null;
  courseId: string;
};

export type Flashcard = {
  id: string;
  question: string;
  answer: string;
  lectureId: string;
};

export type GameSession = {
  id: string;
  playedAt: string;
  correctAnswers: number;
  totalQuestions: number;
  lectureId: string;
  userId: string;
};
