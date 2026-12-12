import { useState, useRef, useEffect } from "react";
import { apiRequest } from "../../services/api";
import {
  Bot,
  X,
  Send,
  Sparkles,
  Minus,
  GripHorizontal,
} from "lucide-react";

const BTN_KEY = "agentBtnPos";
const PANEL_KEY = "agentPanelPos";
const EDGE_GAP = 16;
const BTN_SIZE = 56;
const PANEL_W = 380;

function readPos(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (
      typeof p?.x === "number" &&
      typeof p?.y === "number"
    ) {
      return p;
    }
    return null;
  } catch {
    return null;
  }
}

function savePos(key, pos) {
  try {
    localStorage.setItem(key, JSON.stringify(pos));
  } catch {
    // Ignore storage quota errors
  }
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), Math.max(min, max));
}

function isMobileView() {
  return window.innerWidth < 768;
}

function defaultBtnPos() {
  return {
    x: window.innerWidth - BTN_SIZE - EDGE_GAP,
    y: window.innerHeight - BTN_SIZE - EDGE_GAP,
  };
}

function clampBtnPos(p) {
  const topMin = isMobileView() ? 72 : EDGE_GAP;
  const maxX = window.innerWidth - BTN_SIZE - EDGE_GAP;
  const maxY = window.innerHeight - BTN_SIZE - EDGE_GAP;
  return {
    x: clamp(p.x, EDGE_GAP, maxX),
    y: clamp(p.y, topMin, maxY),
  };
}

function snapBtnCorner(p) {
  const c = clampBtnPos(p);
  const topMin = isMobileView() ? 72 : EDGE_GAP;
  const maxX = window.innerWidth - BTN_SIZE - EDGE_GAP;
  const maxY = window.innerHeight - BTN_SIZE - EDGE_GAP;
  const midX = window.innerWidth / 2;
  const midY = window.innerHeight / 2;
  return {
    x: c.x + BTN_SIZE / 2 < midX ? EDGE_GAP : maxX,
    y: c.y + BTN_SIZE / 2 < midY ? topMin : maxY,
  };
}

function defaultPanelPos() {
  const x = window.innerWidth - PANEL_W - EDGE_GAP;
  const h = Math.min(540, window.innerHeight * 0.8);
  const y = window.innerHeight - h - 88;
  return clampPanelPos({ x, y });
}

function clampPanelPos(p) {
  const maxX = window.innerWidth - PANEL_W - EDGE_GAP;
  const maxY = window.innerHeight - 120;
  return {
    x: clamp(p.x, EDGE_GAP, maxX),
    y: clamp(p.y, EDGE_GAP, maxY),
  };
}

function TypingIndicator() {
  return (
    <div className="assistant-message assistant">
      <div className="assistant-avatar">
        <Bot size={14} />
      </div>
      <div className="assistant-bubble typing-dots">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
    </div>
  );
}

function Message({ item }) {
  const isUser = item.role === "user";
  return (
    <div className={`assistant-message ${item.role}`}>
      {!isUser && (
        <div className="assistant-avatar">
          <Bot size={14} />
        </div>
      )}
      <div className="assistant-bubble">
        <p>{item.content}</p>
        {item.time && (
          <span className="message-time">{item.time}</span>
        )}
      </div>
      {isUser && <div className="user-avatar">You</div>}
    </div>
  );
}

function readStoredName() {
  try {
    const s = localStorage.getItem("user");
    return s ? JSON.parse(s)?.name || "" : "";
  } catch {
    return "";
  }
}

function Assistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userName, setUserName] = useState(readStoredName);
  const [isMobile, setIsMobile] = useState(isMobileView);
  const [btnPos, setBtnPos] = useState(() =>
    clampBtnPos(readPos(BTN_KEY) || defaultBtnPos())
  );
  const [panelPos, setPanelPos] = useState(() =>
    clampPanelPos(readPos(PANEL_KEY) || defaultPanelPos())
  );
  const [sheetDragY, setSheetDragY] = useState(0);
  const [draggingBtn, setDraggingBtn] = useState(false);
  const [draggingPanel, setDraggingPanel] = useState(false);

  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    function onResize() {
      setIsMobile(isMobileView());
      setBtnPos((prev) => clampBtnPos(prev));
      setPanelPos((prev) => clampPanelPos(prev));
    }
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTo({
        top: bodyRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    if (inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
    let active = true;
    apiRequest("/auth/me")
      .then((res) => {
        const name = res?.name || res?.user?.name || "";
        if (active && name) {
          setUserName(name);
          if (res?.user) {
            const u = JSON.stringify(res.user);
            localStorage.setItem("user", u);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    function syncUser() {
      setUserName(readStoredName());
    }
    window.addEventListener("userUpdated", syncUser);
    return () => {
      window.removeEventListener("userUpdated", syncUser);
    };
  }, []);

  function onBtnPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = btnPos;
    let moved = false;
    let curPos = orig;
    dragRef.current = "btn";
    setDraggingBtn(true);

    function onMove(ev) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.hypot(dx, dy) >= 6) moved = true;
      if (!moved) return;
      curPos = clampBtnPos({
        x: orig.x + dx,
        y: orig.y + dy,
      });
      setBtnPos(curPos);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDraggingBtn(false);
      dragRef.current = null;
      if (moved) {
        const snapped = snapBtnCorner(curPos);
        setBtnPos(snapped);
        savePos(BTN_KEY, snapped);
      } else {
        setIsOpen((c) => !c);
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function onHeaderPointerDown(e) {
    if (e.target.closest("button")) return;
    if (e.button !== undefined && e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = panelPos;
    let curPanel = orig;
    let curSheetY = 0;
    setDraggingPanel(true);

    function onMove(ev) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (isMobileView()) {
        curSheetY = Math.max(0, dy);
        setSheetDragY(curSheetY);
      } else {
        curPanel = clampPanelPos({
          x: orig.x + dx,
          y: orig.y + dy,
        });
        setPanelPos(curPanel);
      }
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDraggingPanel(false);
      if (isMobileView()) {
        if (curSheetY > 90) {
          setIsOpen(false);
        }
        setSheetDragY(0);
      } else {
        const finalPos = clampPanelPos(curPanel);
        setPanelPos(finalPos);
        savePos(PANEL_KEY, finalPos);
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  const getNow = () =>
    new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleSend = async () => {
    const text = message.trim();
    if (!text || isLoading) return;

    const userMsg = {
      role: "user",
      content: text,
      time: getNow(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setMessage("");
    setIsLoading(true);

    try {
      const history = messages.map(({ role, content }) => ({
        role,
        content,
      }));
      const res = await apiRequest("/assistant", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          history,
          userName,
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.answer,
          time: getNow(),
        },
      ]);
    } catch (err) {
      const fallback =
        "Assistant could not respond right now.";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err?.message || fallback,
          time: getNow(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const panelStyle = isMobile
    ? {
        transform: isOpen
          ? `translateY(${sheetDragY}px)`
          : "translateY(105%)",
        transition: draggingPanel
          ? "none"
          : "transform 0.25s ease",
      }
    : {
        left: `${panelPos.x}px`,
        top: `${panelPos.y}px`,
        right: "auto",
        bottom: "auto",
        transition: draggingPanel
          ? "none"
          : "opacity 0.22s ease, transform 0.22s ease",
      };

  const btnStyle = {
    left: `${btnPos.x}px`,
    top: `${btnPos.y}px`,
    right: "auto",
    bottom: "auto",
    transition: draggingBtn
      ? "none"
      : "left 0.2s ease, top 0.2s ease",
  };

  const clsPanel = `assistant-panel ${
    isOpen ? "open" : ""
  }`;
  const clsBtn = `assistant-button ${
    isOpen ? "active" : ""
  }`;

  return (
    <>
      <div className={clsPanel} style={panelStyle}>
        <div
          className="assistant-header assistant-drag-handle"
          onPointerDown={onHeaderPointerDown}
        >
          <span className="assistant-sheet-grip" />
          <div className="assistant-header-info">
            <div className="assistant-header-icon">
              <Sparkles size={16} />
            </div>
            <div>
              <span className="assistant-header-title">
                Pennywise AI
              </span>
              <span className="assistant-header-status">
                <span className="status-dot" />
                Online
              </span>
            </div>
          </div>

          <div className="assistant-header-actions">
            <span
              className="assistant-grip-icon"
              aria-hidden="true"
            >
              <GripHorizontal size={16} />
            </span>
            <button
              type="button"
              className="assistant-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Minimize assistant"
              title="Minimize"
            >
              <Minus size={18} />
            </button>
            <button
              type="button"
              className="assistant-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="assistant-body" ref={bodyRef}>
          {messages.length === 0 && !isLoading && (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon">
                <Bot size={28} />
              </div>
              <p className="assistant-welcome-title">
                Hi, I&apos;m Pennywise AI!
              </p>
              <p className="assistant-welcome-sub">
                Ask about your expenses, income, or budgets.
              </p>
              <div className="assistant-suggestions">
                {[
                  "How much did I spend this month?",
                  "Show my top categories",
                  "Am I over budget?",
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="suggestion-chip"
                    onClick={() => setMessage(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((item, idx) => (
            <Message key={idx} item={item} />
          ))}

          {isLoading && <TypingIndicator />}
        </div>

        <div className="assistant-input-area">
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask Pennywise AI..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            aria-label="Chat input"
          />
          <button
            type="button"
            className={`assistant-send-btn ${
              isLoading ? "loading" : ""
            }`}
            onClick={handleSend}
            disabled={isLoading || !message.trim()}
            aria-label="Send message"
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      <button
        type="button"
        className={clsBtn}
        style={btnStyle}
        title="Drag or click Pennywise AI"
        onPointerDown={onBtnPointerDown}
        aria-label="Toggle AI assistant"
      >
        <span className="assistant-button-inner">
          {isOpen ? <X size={22} /> : <Bot size={22} />}
        </span>
        {!isOpen && (
          <span className="assistant-button-pulse" />
        )}
      </button>
    </>
  );
}

export default Assistant;
