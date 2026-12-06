import React from "react";
import QuizRunner from "./QuizRunner";

const ProblemSolvingTest = ({ onComplete }) => (
  <QuizRunner
    quizId="problemsolvingtest"
    title="Problem-Solving Test"
    endpoint="/api/submit-logic-test/"
    formatResponses={(answers, questions) =>
      answers.map((a, i) => questions[i].options[a.answer])
    }
    onComplete={onComplete}
  />
);

export default ProblemSolvingTest;
