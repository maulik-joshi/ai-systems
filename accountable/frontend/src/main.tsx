import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppContent, ThemeProvider } from "./App";
import { AuthGate } from "./features/auth/AuthGate";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthGate>
          <AppContent />
        </AuthGate>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
