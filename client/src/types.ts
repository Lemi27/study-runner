export type Course = {
  id: string;
  name: string;
  _count?: { lectures: number };
};

export type Lecture = {
  id: string;
  name: string | null;
  courseId: string;
  /** Present in a course's list of lectures. */
  flashcardCount?: number;
};

export type Flashcard = {
  id: string;
  question: string;
  answer: string;
  lectureId: string;
  dueAt: string | null;
  missCount: number;
  rightInARow: number;
};

export type PastRun = {
  id: string;
  playedAt: string;
  correctAnswers: number;
  totalQuestions: number;
  /** Null for runs from before finish lines existed. */
  finished: boolean | null;
};

export type ShopItem = {
  id: string;
  kind: "character" | "world";
  price: number;
  owned: boolean;
};

export type Home = {
  coins: number;
  dailyGoal: number;
  character: string;
  world: string;
  today: { day: string; answered: number; correct: number; goalMet: boolean };
  streak: { count: number; atRisk: boolean };
  week: { day: string; goalMet: boolean }[];
  cards: { total: number; new: number; due: number; weak: number };
  exams: { id: string; name: string; date: string; course: string }[];
  shop: ShopItem[];
};

export type Exam = {
  id: string;
  name: string;
  date: string;
  courseId: string;
  course: string;
  lectureIds: string[];
  cards: { total: number; unseen: number; weak: number; solid: number };
};

export type RunCard = {
  id: string;
  question: string;
  answer: string;
  lectureId: string;
  courseId: string;
  source: string;
  wrong?: string[][];
};

export type NextRun = {
  title: string;
  /** The cards are in the order to ask them. */
  inOrder?: boolean;
  cards: RunCard[];
  /** Cards that may lend their answers as wrong options. */
  pool: Pick<RunCard, "question" | "answer" | "lectureId" | "courseId">[];
};

export type SavedRun = {
  run: { answerCoins: number; trackCoins: number; bonusCoins: number };
  home: Home;
};
