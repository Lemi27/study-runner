-- CreateIndex
CREATE INDEX "Course_userId_idx" ON "Course"("userId");

-- CreateIndex
CREATE INDEX "Lecture_courseId_idx" ON "Lecture"("courseId");

-- CreateIndex
CREATE INDEX "GameSession_lectureId_idx" ON "GameSession"("lectureId");

-- CreateIndex
CREATE INDEX "Run_lectureId_idx" ON "Run"("lectureId");

-- CreateIndex
CREATE INDEX "Run_examId_idx" ON "Run"("examId");

-- CreateIndex
CREATE INDEX "Exam_courseId_idx" ON "Exam"("courseId");

-- CreateIndex
CREATE INDEX "ExamLecture_lectureId_idx" ON "ExamLecture"("lectureId");
