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
