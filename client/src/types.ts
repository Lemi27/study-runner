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
