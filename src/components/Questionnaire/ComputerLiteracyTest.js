import React from "react";
import QuizRunner from "./QuizRunner";

const ComputerLiteracyTest = ({ onComplete }) => (
  <QuizRunner
    quizId="computerliteracytest"
    title="Computer Literacy Test"
    endpoint="/api/submit-literacy-test/"
    formatResponses={(answers, questions) =>
      answers.map((a, i) => questions[i].options[a.answer])
    }
    onComplete={onComplete}
  />
);

export default ComputerLiteracyTest;
