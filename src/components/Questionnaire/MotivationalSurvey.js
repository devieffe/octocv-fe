import React from "react";
import QuizRunner from "./QuizRunner";

const MotivationalSurvey = ({ onComplete }) => (
  <QuizRunner
    quizId="motivationalSurvey"
    title="Motivational Survey"
    endpoint="/api/submit-motivation-test/"
    formatResponses={(answers) => answers.map((a) => a.answer)}
    onComplete={onComplete}
  />
);

export default MotivationalSurvey;
