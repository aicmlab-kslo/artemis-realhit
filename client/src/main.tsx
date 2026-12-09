import { readStoredLang, setLang } from "@/lib/i18n";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

setLang(readStoredLang());

createRoot(document.getElementById("root")!).render(<App />);
