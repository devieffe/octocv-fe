import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  careerPath: "",
  questionnaireAnswers: {},
  generatedCV: null,
  isProcessing: false,
};

const cvSlice = createSlice({
  name: "cv",
  initialState,
  reducers: {
    setCareerPath: (state, action) => {
      state.careerPath = action.payload;
    },
    setQuestionnaireAnswers: (state, action) => {
      state.questionnaireAnswers = action.payload;
    },
    setProcessing: (state, action) => {
      state.isProcessing = action.payload;
    },
    setGeneratedCV: (state, action) => {
      state.generatedCV = action.payload;
      state.isProcessing = false;
    },
  },
});

export const { setCareerPath, setQuestionnaireAnswers, setProcessing, setGeneratedCV } = cvSlice.actions;
export default cvSlice.reducer;
