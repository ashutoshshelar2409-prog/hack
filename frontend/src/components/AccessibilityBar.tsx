"use client";

import { useEffect, useState } from "react";

type ContrastTheme = "default" | "amber" | "blue" | "high-contrast";
type LangCode = "en" | "hi" | "mr";

const SPOKEN_SUMMARY: Record<LangCode, string> = {
  en: "Welcome to RESQNET. Use this platform to report emergencies, track help in real time, and find nearby shelters and safety guides. For immediate danger in India, call 112.",
  hi: "RESQNET में आपका स्वागत है। आपातकाल की रिपोर्ट करने, मदद की स्थिति देखने, और नजदीकी आश्रय व सुरक्षा जानकारी पाने के लिए इस प्लेटफॉर्म का उपयोग करें। तत्काल खतरे में 112 पर कॉल करें।",
  mr: "RESQNET मध्ये आपले स्वागत आहे. आपत्कालीन परिस्थिती कळवण्यासाठी, मदतीची स्थिती पाहण्यासाठी आणि जवळचे निवारा केंद्र व सुरक्षा माहिती मिळवण्यासाठी या प्रणालीचा वापर करा. तात्काळ धोक्यात 112 वर कॉल करा.",
};

export function AccessibilityBar({ targetId = "main-content" }: { targetId?: string }) {
  const [fontScale, setFontScale] = useState<number>(100);
  const [theme, setTheme] = useState<ContrastTheme>("default");
  const [lang, setLang] = useState<LangCode>("en");
  const [speaking, setSpeaking] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [captionText, setCaptionText] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    try {
      const savedScale = Number(localStorage.getItem("resqnet_font_scale") || "100");
      const savedTheme = (localStorage.getItem("resqnet_contrast") as ContrastTheme) || "default";
      const savedLang = (localStorage.getItem("resqnet_lang") as LangCode) || "en";
      if (savedScale >= 85 && savedScale <= 130) setFontScale(savedScale);
      setTheme(savedTheme);
      setLang(savedLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
    try {
      localStorage.setItem("resqnet_font_scale", String(fontScale));
    } catch {
      // Ignore
    }
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.setAttribute("data-a11y-theme", theme);
    try {
      localStorage.setItem("resqnet_contrast", theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("resqnet_lang", lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  function handleStopSpeech() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function handleReadAloud() {
    const textToRead = SPOKEN_SUMMARY[lang];
    setCaptionText(textToRead);
    setShowCaptions(true);

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeaking(false);
      return;
    }

    if (speaking) {
      handleStopSpeech();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = lang === "hi" ? "hi-IN" : lang === "mr" ? "mr-IN" : "en-IN";
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="a11y-bar-wrap" role="region" aria-label="Accessibility toolbar">
      <div className="a11y-bar-inner">
        <a href={`#${targetId}`} className="a11y-skip-btn">
          Skip to Main Content
        </a>

        <span className="a11y-sep" aria-hidden="true">
          |
        </span>

        {/* Font Size Controls */}
        <div className="a11y-group" role="group" aria-label="Text size">
          <button
            type="button"
            className={`a11y-font-btn ${fontScale > 100 ? "active" : ""}`}
            onClick={() => setFontScale((s) => Math.min(125, s + 12.5))}
            aria-label="Increase text size"
          >
            A+
          </button>
          <button
            type="button"
            className={`a11y-font-btn ${fontScale === 100 ? "active" : ""}`}
            onClick={() => setFontScale(100)}
            aria-label="Reset text size"
          >
            A
          </button>
          <button
            type="button"
            className={`a11y-font-btn ${fontScale < 100 ? "active" : ""}`}
            onClick={() => setFontScale((s) => Math.max(87.5, s - 12.5))}
            aria-label="Decrease text size"
          >
            A-
          </button>
        </div>

        <span className="a11y-sep" aria-hidden="true">
          |
        </span>

        {/* Contrast Swatches */}
        <div className="a11y-group" role="group" aria-label="Color contrast themes">
          <button
            type="button"
            className={`a11y-swatch swatch-amber ${theme === "amber" ? "active" : ""}`}
            onClick={() => setTheme("amber")}
            aria-label="Amber high-contrast theme"
            title="Amber theme"
          />
          <button
            type="button"
            className={`a11y-swatch swatch-blue ${theme === "blue" ? "active" : ""}`}
            onClick={() => setTheme("blue")}
            aria-label="Blue high-contrast theme"
            title="Blue theme"
          />
          <button
            type="button"
            className={`a11y-swatch swatch-default ${theme === "default" ? "active" : ""}`}
            onClick={() => setTheme("default")}
            aria-label="Default green theme"
            title="Default green theme"
          />
          <button
            type="button"
            className={`a11y-swatch swatch-black ${theme === "high-contrast" ? "active" : ""}`}
            onClick={() => setTheme("high-contrast")}
            aria-label="Pure black high-contrast theme"
            title="High contrast black"
          />
        </div>

        <span className="a11y-sep" aria-hidden="true">
          |
        </span>

        {/* Language Selector */}
        <label htmlFor="a11y-lang-select" className="sr-only">
          Select language
        </label>
        <select
          id="a11y-lang-select"
          className="a11y-lang-select"
          value={lang}
          onChange={(e) => setLang(e.target.value as LangCode)}
          aria-label="Language"
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी (Hindi)</option>
          <option value="mr">मराठी (Marathi)</option>
        </select>

        <span className="a11y-sep" aria-hidden="true">
          |
        </span>

        {/* Voice Read-Aloud & Visual Captions */}
        <button
          type="button"
          className={`a11y-action-btn ${speaking ? "active" : ""}`}
          onClick={handleReadAloud}
          aria-pressed={speaking}
        >
          <span aria-hidden="true">{speaking ? "⏹" : "🔊"}</span>
          <span>{speaking ? "Stop Voice" : "Voice Assist"}</span>
        </button>

        <button
          type="button"
          className={`a11y-action-btn ${panelOpen ? "active" : ""}`}
          onClick={() => setPanelOpen((p) => !p)}
          aria-expanded={panelOpen}
        >
          <span aria-hidden="true">♿</span>
          <span>Accessibility</span>
        </button>
      </div>

      {/* Live Visual Captions for Deaf / Hard-of-Hearing Users */}
      {showCaptions && captionText && (
        <div className="a11y-captions-bar" role="status" aria-live="polite">
          <div>
            <strong>Visual Captions:</strong> {captionText}
          </div>
          <button
            type="button"
            className="a11y-caption-close"
            onClick={() => {
              handleStopSpeech();
              setShowCaptions(false);
            }}
            aria-label="Close visual captions"
          >
            ✕
          </button>
        </div>
      )}

      {/* Expandable Accessibility Info Panel */}
      {panelOpen && (
        <div className="a11y-info-panel" role="region" aria-label="Accessibility options summary">
          <span>
            <strong>Accessibility Support:</strong> Use <strong>A+ / A / A-</strong> to resize text,
            color swatches for high contrast, <strong>Voice Assist</strong> to hear page instructions
            aloud, and <strong>Visual Captions</strong> for deaf or hard-of-hearing users.
          </span>
        </div>
      )}
    </div>
  );
}
