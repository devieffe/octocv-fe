import './index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { store, persistor } from "./store"; 
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react"; 
import { ThemeProvider } from "./context/ThemeContext";
import 'jquery';
import '@popperjs/core';
import App from './App';
import VisualSelectionLayer from './components/VisualSelectionLayer';
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <Provider store={store}>
    <PersistGate loading={null} persistor={persistor}>
      <ThemeProvider>
        <VisualSelectionLayer vars={{ color: "rgba(255, 101, 161, 0.25)", opacity: 1, blend: "normal", merge: "16px" }} />
        <App />
      </ThemeProvider>
    </PersistGate>
  </Provider>
);

reportWebVitals();
