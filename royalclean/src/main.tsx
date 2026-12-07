import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/google-sans-flex/wght.css";
import "@fontsource-variable/fraunces/wght.css";
import App from "./App";
import "./theme.css";
import "./styles.css";
import "./workflow.css";
import "./os.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
